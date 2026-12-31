package com.vtaper;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.vtaper.config.AppConfig;
import com.vtaper.controller.ApiControllers;
import com.vtaper.dto.ApiDtos.PlanRequest;
import com.vtaper.exception.GlobalExceptionHandler;
import com.vtaper.service.GeminiClientService;
import com.vtaper.service.GoogleSheetsSyncService;
import com.vtaper.service.PlanGeneratorService;
import com.vtaper.service.RateLimitService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(ApiControllers.class)
@AutoConfigureMockMvc(addFilters = false)
@Import({PlanGeneratorService.class, GlobalExceptionHandler.class})
class PlanControllerTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper mapper;

    @MockitoBean GeminiClientService geminiClientService;
    @MockitoBean GoogleSheetsSyncService googleSheetsSyncService;
    @MockitoBean RateLimitService rateLimitService;

    @Test
    void healthEndpointReturnsUpAndGeminiStatus() throws Exception {
        when(geminiClientService.isConfigured()).thenReturn(false);
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"))
                .andExpect(jsonPath("$.version").value("3.0.0"))
                .andExpect(jsonPath("$.geminiConfigured").value(false));
    }

    @Test
    void generatePlanReturns200ForValidRequest() throws Exception {
        PlanRequest req = new PlanRequest(
                "Aarav", 24, "Male", 176, 76, 71,
                List.of("vtaper", "fatloss"), List.of("bands", "dumbbells"), 5, "Vegetarian"
        );
        mockMvc.perform(post("/api/plans/generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(mapper.writeValueAsString(req)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.targets.kcal").isNumber())
                .andExpect(jsonPath("$.targets.proteinG").isNumber());
    }

    @Test
    void generatePlanReturnsStructured400OnInvalidPayload() throws Exception {
        String badJson = """
                {"name":"","age":10,"sex":"Male","heightCm":90,"weightKg":20,"targetWeightKg":20,"goals":[],"equipment":[],"daysPerWeek":1,"diet":""}
                """;
        mockMvc.perform(post("/api/plans/generate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Validation Failed"))
                .andExpect(jsonPath("$.fieldErrors.name").exists());
    }
}
