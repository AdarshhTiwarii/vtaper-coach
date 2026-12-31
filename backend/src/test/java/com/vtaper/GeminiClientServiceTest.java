package com.vtaper;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.vtaper.config.AppConfig.GeminiProperties;
import com.vtaper.dto.ApiDtos.ChatMessage;
import com.vtaper.dto.ApiDtos.CoachChatRequest;
import com.vtaper.service.GeminiClientService;
import org.junit.jupiter.api.Test;
import org.springframework.web.client.RestClient;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GeminiClientServiceTest {

    @Test
    void reportsUnconfiguredWhenApiKeyBlank() {
        GeminiProperties props = new GeminiProperties("", "gemini-2.5-flash", "https://generativelanguage.googleapis.com/v1beta");
        GeminiClientService service = new GeminiClientService(RestClient.builder().build(), props, new ObjectMapper());
        assertThat(service.isConfigured()).isFalse();
        assertThat(service.getModel()).isEqualTo("gemini-2.5-flash");
    }

    @Test
    void throwsClearMessageWhenChatCalledWithoutKey() {
        GeminiProperties props = new GeminiProperties(null, "", "https://generativelanguage.googleapis.com/v1beta");
        GeminiClientService service = new GeminiClientService(RestClient.builder().build(), props, new ObjectMapper());
        CoachChatRequest req = new CoachChatRequest("sys", "bro", List.of(new ChatMessage("user", "Hi")));
        assertThatThrownBy(() -> service.chat(req))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("GEMINI_API_KEY");
    }
}
