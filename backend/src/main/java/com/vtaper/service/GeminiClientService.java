package com.vtaper.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.vtaper.config.AppConfig.GeminiProperties;
import com.vtaper.dto.ApiDtos.*;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * Server-side Gemini client keeping GEMINI_API_KEY strictly off the browser.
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
        return new CoachChatResponse(text, props.model());
    }

    public FoodItemsResponse parseMealText(String mealText) {
        ensureKey();
        String prompt = "Parse this meal description into estimated macros: \"" + mealText
                + "\". Respond strictly as a JSON array: [{\"name\":\"Item\",\"kcal\":120,\"p\":6,\"c\":15,\"f\":4,\"fib\":2}]. No markdown fences.";
        String raw = invokeGemini(Map.of("contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))));
        return new FoodItemsResponse(parseItemsJson(raw), props.model());
    }

    public FoodItemsResponse analyzeFoodPhoto(FoodLensRequest req) {
        ensureKey();
        String prompt = "Identify every food item on this plate and estimate macros. User note: \""
                + (req.note() == null ? "none" : req.note())
                + "\". Respond strictly as a JSON array: [{\"name\":\"Item (portion)\",\"kcal\":180,\"p\":8,\"c\":26,\"f\":5,\"fib\":3}]. No markdown fences.";
        Map<String, Object> body = Map.of("contents", List.of(Map.of("parts", List.of(
                Map.of("text", prompt),
                Map.of("inline_data", Map.of("mime_type", req.mimeType(), "data", req.imageBase64()))
        ))));
        String raw = invokeGemini(body);
        return new FoodItemsResponse(parseItemsJson(raw), props.model() + "-vision");
    }

    private void ensureKey() {
        if (!isConfigured()) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured on the server. Set it in .env or use BYO key mode in the app.");
        }
    }

    private String invokeGemini(Map<String, Object> body) {
        String uri = props.baseUrl() + "/models/" + props.model() + ":generateContent?key=" + props.apiKey();
        String json = restClient.post()
                .uri(uri)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(String.class);
        try {
            JsonNode root = mapper.readTree(json);
            return root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
        } catch (Exception e) {
            throw new IllegalStateException("Failed to parse Gemini response.");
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
