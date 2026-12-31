package com.vtaper.dto;

import jakarta.validation.constraints.*;
import java.time.Instant;
import java.util.List;
import java.util.Map;

public final class ApiDtos {
    private ApiDtos() {}

    public record PlanRequest(
            @NotBlank String name,
            @Min(14) @Max(85) int age,
            @NotBlank String sex,
            @Min(120) @Max(225) double heightCm,
            @Min(30) @Max(250) double weightKg,
            @Min(30) @Max(250) double targetWeightKg,
            @NotEmpty List<String> goals,
            @NotEmpty List<String> equipment,
            @Min(3) @Max(6) int daysPerWeek,
            @NotBlank String diet
    ) {}

    public record MacroTargets(int kcal, int proteinG, int carbsG, int fatG, int fibreG) {}

    public record PlanResponse(
            double bmr,
            double maintenanceKcal,
            MacroTargets targets,
            String splitSummary,
            List<String> priorityMovements,
            Instant generatedAt
    ) {}

    public record ChatMessage(@NotBlank String role, @NotBlank String text) {}

    public record CoachChatRequest(
            String systemPrompt,
            String coachStyle,
            @NotEmpty @Size(max = 30) List<ChatMessage> messages
    ) {}

    public record CoachChatResponse(String reply, String provider) {}

    public record FoodParseRequest(@NotBlank @Size(max = 500) String text) {}

    public record FoodLensRequest(
            @NotBlank String imageBase64,
            @NotBlank String mimeType,
            @Size(max = 250) String note
    ) {}

    public record FoodItemEstimate(String name, double kcal, double p, double c, double f, double fib) {}

    public record FoodItemsResponse(List<FoodItemEstimate> items, String provider) {}

    public record SheetsSyncRequest(
            @NotBlank String sheetTitle,
            @NotEmpty Map<String, List<List<Object>>> tabs
    ) {}

    public record SheetsSyncResponse(boolean synced, String sheetUrl, String message, Instant syncedAt) {}

    public record HealthResponse(String status, String service, String version, boolean geminiConfigured, Instant timestamp) {}

    public record ApiError(
            Instant timestamp,
            int status,
            String error,
            String message,
            Map<String, String> fieldErrors
    ) {}
}
