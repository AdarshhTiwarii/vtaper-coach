package com.vtaper;

import com.vtaper.dto.ApiDtos.SheetsSyncRequest;
import com.vtaper.dto.ApiDtos.SheetsSyncResponse;
import com.vtaper.service.GoogleSheetsSyncService;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class GoogleSheetsSyncServiceTest {

    private final GoogleSheetsSyncService service = new GoogleSheetsSyncService();

    @Test
    void rejectsMissingBearerToken() {
        SheetsSyncRequest req = new SheetsSyncRequest("V-Taper", Map.of("Profile", List.of(List.of("Name", "Aarav"))));
        assertThatThrownBy(() -> service.sync(req, null))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("OAuth2");
    }

    @Test
    void validatesWorkbookTabsWithBearerToken() {
        SheetsSyncRequest req = new SheetsSyncRequest("V-Taper", Map.of(
                "Profile", List.of(List.of("Name", "Aarav")),
                "MealPlan", List.of(List.of("Meal", "Food"))
        ));
        SheetsSyncResponse res = service.sync(req, "Bearer valid-test-token");
        assertThat(res.synced()).isTrue();
        assertThat(res.message()).contains("2 tabs");
    }
}
