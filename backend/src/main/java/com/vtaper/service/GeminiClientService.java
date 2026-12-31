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
        return (props.model() == null || props.model().isBlank()) ? "gemini-4-hydrogen" : props.model().trim();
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
        String text = invokeGemini(body);
        return new CoachChatResponse(text, getModel());
    }

    public FoodItemsResponse parseMealText(String mealText) {
        ensureKey();
        String prompt = "Parse this meal description into estimated macros: \"" + mealText
                + "\". Return a JSON array matching: [{\"name\":\"Item\",\"kcal\":120,\"p\":6,\"c\":15,\"f\":4,\"fib\":2}].";
        Map<String, Object> body = Map.of(
                "generationConfig", Map.of("responseMimeType", "application/json"),
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
        );
        String raw = invokeGemini(body);
        return new FoodItemsResponse(parseItemsJson(raw), getModel());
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
        String raw = invokeGemini(body);
        return new FoodItemsResponse(parseItemsJson(raw), getModel() + "-vision");
    }

    private void ensureKey() {
        if (!isConfigured()) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured on the server. Set it in .env or use BYO key mode in the app.");
        }
    }

    private String invokeGemini(Map<String, Object> body) {
        String uri = props.baseUrl() + "/models/" + getModel() + ":generateContent";
        try {
            String json = restClient.post()
                    .uri(uri)
                    .contentType(MediaType.APPLICATION_JSON)
                    .header("x-goog-api-key", props.apiKey())
                    .body(body)
                    .retrieve()
                    .body(String.class);
            JsonNode root = mapper.readTree(json);
            return root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
        } catch (RestClientResponseException ex) {
            int code = ex.getStatusCode().value();
            if (code == 429) {
                throw new RateLimitExceededException("Gemini free-tier quota temporarily busy (429). Retry shortly.");
            }
            if (code == 400 || code == 403) {
                throw new IllegalStateException("Gemini API key was rejected (" + code + "). Check GEMINI_API_KEY on server.");
            }
            throw new IllegalStateException("Gemini API error (" + code + ").");
        } catch (Exception e) {
            throw new IllegalStateException("Failed to call or parse Gemini response.");
        }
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
