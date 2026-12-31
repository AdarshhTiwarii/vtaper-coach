package com.vtaper;

import com.vtaper.dto.ApiDtos.PlanRequest;
import com.vtaper.dto.ApiDtos.PlanResponse;
import com.vtaper.service.PlanGeneratorService;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PlanGeneratorServiceTest {

    private final PlanGeneratorService service = new PlanGeneratorService();

    @Test
    void generatesSafeFatLossMacrosForVTaperMale() {
        PlanRequest req = new PlanRequest(
                "Aarav", 24, "Male", 176, 76, 71,
                List.of("vtaper", "fatloss"), List.of("bands", "dumbbells"), 5, "Vegetarian"
        );
        PlanResponse res = service.generate(req);
        assertThat(res.bmr()).isGreaterThan(1700);
        assertThat(res.targets().kcal()).isGreaterThanOrEqualTo(1500);
        assertThat(res.targets().kcal()).isLessThan((int) res.maintenanceKcal());
        assertThat(res.targets().proteinG()).isGreaterThanOrEqualTo(120);
        assertThat(res.priorityMovements()).anyMatch(m -> m.contains("Lat Pulldown"));
    }

    @Test
    void respectsMinimumFemaleFloorEvenUnderAggressiveCut() {
        PlanRequest req = new PlanRequest(
                "Priya", 28, "Female", 156, 52, 49,
                List.of("fatloss"), List.of("bands"), 3, "Vegetarian"
        );
        PlanResponse res = service.generate(req);
        assertThat(res.targets().kcal()).isGreaterThanOrEqualTo(1200);
        assertThat(res.splitSummary()).contains("3-Day");
    }

    @Test
    void handlesBodyRecompositionWhenBothFatLossAndMuscleSelected() {
        PlanRequest req = new PlanRequest(
                "Rohan", 25, "Male", 178, 78, 75,
                List.of("fatloss", "muscle", "vtaper"), List.of("gym", "bands"), 5, "Non-veg"
        );
        PlanResponse res = service.generate(req);
        assertThat(res.targets().kcal()).isCloseTo((int) Math.round((res.maintenanceKcal() - 200) / 10.0) * 10, org.assertj.core.data.Offset.offset(15));
    }
}
