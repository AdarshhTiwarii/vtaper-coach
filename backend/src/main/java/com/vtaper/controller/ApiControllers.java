package com.vtaper.controller;

import com.vtaper.dto.ApiDtos.*;
import com.vtaper.service.GeminiClientService;
import com.vtaper.service.GoogleSheetsSyncService;
import com.vtaper.service.PlanGeneratorService;
import com.vtaper.service.RateLimitService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;

@RestController
@RequestMapping("/api")
public class ApiControllers {
    private final PlanGeneratorService planService;
    private final GeminiClientService geminiService;
    private final GoogleSheetsSyncService sheetsService;
    private final RateLimitService rateLimitService;

    public ApiControllers(PlanGeneratorService planService,
                          GeminiClientService geminiService,
                          GoogleSheetsSyncService sheetsService,
                          RateLimitService rateLimitService) {
        this.planService = planService;
        this.geminiService = geminiService;
        this.sheetsService = sheetsService;
        this.rateLimitService = rateLimitService;
    }

    @GetMapping("/health")
    @Tag(name = "System")
    @Operation(summary = "Service health & Gemini readiness check")
    public HealthResponse health() {
        return new HealthResponse("UP", "vtaper-backend", "3.0.0", geminiService.isConfigured(), Instant.now());
    }

    @PostMapping("/plans/generate")
    @Tag(name = "Plans")
    @Operation(summary = "Generate safe V-Taper calorie, macro & split plan")
    public PlanResponse generatePlan(@Valid @RequestBody PlanRequest req) {
        return planService.generate(req);
    }

    @PostMapping("/coach/chat")
    @Tag(name = "AI Coach")
    @Operation(summary = "Chat with Gemini AI Coach using selected persona")
    public CoachChatResponse coachChat(@Valid @RequestBody CoachChatRequest req, HttpServletRequest http) {
        rateLimitService.checkAllowed(clientKey(http));
        return geminiService.chat(req);
    }

    @PostMapping("/nutrition/parse")
    @Tag(name = "Nutrition AI")
    @Operation(summary = "Parse voice/text meal description into estimated macros")
    public FoodItemsResponse parseMeal(@Valid @RequestBody FoodParseRequest req, HttpServletRequest http) {
        rateLimitService.checkAllowed(clientKey(http));
        return geminiService.parseMealText(req.text());
    }

    @PostMapping("/lens/analyze")
    @Tag(name = "Nutrition AI")
    @Operation(summary = "Analyze plate photo with Gemini Vision to estimate calories & macros")
    public FoodItemsResponse analyzeLens(@Valid @RequestBody FoodLensRequest req, HttpServletRequest http) {
        rateLimitService.checkAllowed(clientKey(http));
        return geminiService.analyzeFoodPhoto(req);
    }

    @PostMapping("/sheets/sync")
    @Tag(name = "Sync")
    @Operation(summary = "Validate & sync 7-tab personal workbook to user's Google Drive Sheet")
    public SheetsSyncResponse syncSheets(@Valid @RequestBody SheetsSyncRequest req,
                                         @RequestHeader(value = "Authorization", required = false) String authHeader) {
        return sheetsService.sync(req, authHeader);
    }

    private String clientKey(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return req.getRemoteAddr() == null ? "unknown" : req.getRemoteAddr();
    }
}
