package com.vtaper.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vtaper.config.AppConfig.GeminiProperties;
import com.vtaper.dto.ApiDtos.*;
import com.vtaper.exception.GlobalExceptionHandler.RateLimitExceededException;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.List;
import java.util.Map;

/**
 * Server-side Gemini client keeping GEMINI_API_KEY strictly off the browser.
 * Sends credentials via x-goog-api-key header (never query string logs) and
 * requests structured JSON output for nutrition parsing & Vision Food Lens.
 */
@Service
public class GeminiClientService {
    private static final String DEFAULT_FAST_MODEL = "gemini-3.5-flash-lite";
    private static final String FALLBACK_MODEL = "gemini-4-hydrogen";

    private final RestClient restClient;
    private final GeminiProperties props;
    private final ObjectMapper mapper;

    public GeminiClientService(RestClient restClient, GeminiProperties props, ObjectMapper mapper) {
        this.restClient = restClient;
        this.props = props;
        this.mapper = mapper;
    }

    public boolean isConfigured() {
        return props.apiKey() != null && !props.apiKey().isBlank();
    }

    public String getModel() {
        return (props.model() == null || props.model().isBlank()) ? DEFAULT_FAST_MODEL : props.model().trim();
    }

    public CoachChatResponse chat(CoachChatRequest req) {
        ensureKey();
        List<Map<String, Object>> contents = req.messages().stream()
                .map(m -> Map.<String, Object>of(
                        "role", "ai".equalsIgnoreCase(m.role()) ? "model" : "user",
                        "parts", List.of(Map.of("text", m.text()))))
                .toList();
        Map<String, Object> body = Map.of(
                "system_instruction", Map.of("parts", List.of(Map.of("text",
                        req.systemPrompt() == null ? "You are a helpful V-Taper fitness coach." : req.systemPrompt()))),
                "contents", contents
        );
        ModelReply reply = invokeGeminiWithFallback(body);
        return new CoachChatResponse(reply.text(), reply.model());
    }

    public FoodItemsResponse parseMealText(String mealText) {
        ensureKey();
        String prompt = "Parse this meal description into estimated macros: \"" + mealText
                + "\". Return a JSON array matching: [{\"name\":\"Item\",\"kcal\":120,\"p\":6,\"c\":15,\"f\":4,\"fib\":2}].";
        Map<String, Object> body = Map.of(
                "generationConfig", Map.of("responseMimeType", "application/json"),
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
        );
        ModelReply reply = invokeGeminiWithFallback(body);
        return new FoodItemsResponse(parseItemsJson(reply.text()), reply.model());
    }

    public FoodItemsResponse analyzeFoodPhoto(FoodLensRequest req) {
        ensureKey();
        String prompt = "Identify every food item on this plate and estimate realistic Indian/global portion macros. User note: \""
                + (req.note() == null ? "none" : req.note())
                + "\". Return a JSON array matching: [{\"name\":\"Item (portion)\",\"kcal\":180,\"p\":8,\"c\":26,\"f\":5,\"fib\":3}].";
        Map<String, Object> body = Map.of(
                "generationConfig", Map.of("responseMimeType", "application/json"),
                "contents", List.of(Map.of("parts", List.of(
                        Map.of("text", prompt),
                        Map.of("inline_data", Map.of("mime_type", req.mimeType(), "data", req.imageBase64()))
                )))
        );
        ModelReply reply = invokeGeminiWithFallback(body);
        return new FoodItemsResponse(parseItemsJson(reply.text()), reply.model() + "-vision");
    }

    private void ensureKey() {
        if (!isConfigured()) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured on the server. Set it in .env or use BYO key mode in the app.");
        }
    }

    private record ModelReply(String text, String model) {}

    private ModelReply invokeGeminiWithFallback(Map<String, Object> baseBody) {
        String primary = getModel();
        String secondary = primary.equals(DEFAULT_FAST_MODEL) ? FALLBACK_MODEL : DEFAULT_FAST_MODEL;
        List<String> candidates = List.of(primary, secondary);

        int lastStatus = 500;
        for (int i = 0; i < candidates.size(); i++) {
            String model = candidates.get(i);
            try {
                Map<String, Object> body = prepareBodyForModel(baseBody, model);
                String text = invokeSingle(model, body);
                return new ModelReply(text, model);
            } catch (RestClientResponseException ex) {
                int code = ex.getStatusCode().value();
                lastStatus = code;
                if (code == 400 || code == 401 || code == 403) {
                    throw new IllegalStateException("Gemini API key was rejected (" + code + "). Check GEMINI_API_KEY on server.");
                }
                // On 503 (overloaded), 429 (busy), or 404 (deprecated model), fall through to backup model
                if (code != 503 && code != 429 && code != 404) {
                    throw new IllegalStateException("Gemini API error (" + code + ").");
                }
            } catch (Exception e) {
                if (i == candidates.size() - 1) {
                    throw new IllegalStateException("Failed to call or parse Gemini response.");
                }
            }
        }
        if (lastStatus == 429) {
            throw new RateLimitExceededException("Gemini free-tier quota temporarily busy (429). Retry shortly.");
        }
        throw new IllegalStateException("Gemini servers are temporarily busy (" + lastStatus + "). Please retry in a few seconds.");
    }

    private Map<String, Object> prepareBodyForModel(Map<String, Object> baseBody, String model) {
        if (!model.startsWith("gemini-4-")) return baseBody;
        java.util.HashMap<String, Object> copy = new java.util.HashMap<>(baseBody);
        Object existingCfg = copy.get("generationConfig");
        java.util.HashMap<String, Object> genCfg = existingCfg instanceof Map<?, ?> m
                ? new java.util.HashMap<>((Map<String, Object>) m)
                : new java.util.HashMap<>();
        // LOW thinking cuts latency dramatically for interactive fitness coaching & JSON extraction
        genCfg.put("thinkingConfig", Map.of("thinkingLevel", "LOW"));
        copy.put("generationConfig", genCfg);
        return copy;
    }

    private String invokeSingle(String model, Map<String, Object> body) throws Exception {
        String uri = props.baseUrl() + "/models/" + model + ":generateContent";
        String json = restClient.post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_JSON)
                .header("x-goog-api-key", props.apiKey())
                .body(body)
                .retrieve()
                .body(String.class);
        JsonNode root = mapper.readTree(json);
        return root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
    }

    private List<FoodItemEstimate> parseItemsJson(String raw) {
        try {
            String clean = raw.replace("```json", "").replace("```", "").trim();
            return mapper.readValue(clean, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of(new FoodItemEstimate("Estimated meal", 250, 12, 30, 8, 3));
        }
    }
}
