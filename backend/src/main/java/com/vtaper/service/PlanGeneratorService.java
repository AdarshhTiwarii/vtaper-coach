package com.vtaper.service;

import com.vtaper.dto.ApiDtos.MacroTargets;
import com.vtaper.dto.ApiDtos.PlanRequest;
import com.vtaper.dto.ApiDtos.PlanResponse;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.List;

/**
 * Deterministic BMR/TDEE & V-Taper macro engine with safe calorie floors.
 */
@Service
public class PlanGeneratorService {

    public PlanResponse generate(PlanRequest req) {
        boolean isMale = "Male".equalsIgnoreCase(req.sex());
        double bmr = 10 * req.weightKg() + 6.25 * req.heightCm() - 5 * req.age() + (isMale ? 5 : -161);

        List<String> goals = req.goals().stream().map(String::toLowerCase).toList();
        double mult = goals.contains("stamina") ? 1.50 : (req.daysPerWeek() >= 5 ? 1.45 : 1.38);
        double maintenance = bmr * mult;

        double heightM = req.heightCm() / 100.0;
        double bmi = req.weightKg() / (heightM * heightM);

        double kcal = maintenance;
        if (goals.contains("fatloss") && goals.contains("muscle")) {
            kcal = maintenance - 200; // lean body recomposition
        } else if (goals.contains("fatloss") && bmi >= 18.5) {
            kcal = maintenance - 420;
        } else if (goals.contains("muscle")) {
            kcal = maintenance + 260;
        } else if (goals.contains("vtaper") && bmi >= 23.0) {
            kcal = maintenance - 250;
        }

        double floor = Math.max(Math.round(bmr), isMale ? 1500 : 1200);
        int roundedKcal = (int) (Math.round(Math.max(kcal, floor) / 10.0) * 10);

        double referenceWeight = Math.min(req.weightKg(), 25.0 * heightM * heightM);
        double proteinFactor = (goals.contains("muscle") || goals.contains("vtaper")) ? 1.7 : 1.5;
        int proteinG = (int) Math.round(referenceWeight * proteinFactor);
        int fatG = (int) Math.round((roundedKcal * 0.25) / 9.0);
        int carbsG = Math.max(60, (int) Math.round((roundedKcal - proteinG * 4.0 - fatG * 9.0) / 4.0));
        int fibreG = (int) Math.round(Math.max(25, (roundedKcal / 1000.0) * 14.0));

        String split = switch (req.daysPerWeek()) {
            case 3 -> "3-Day Full V-Taper (Upper Width · Legs/Core · Shoulders/Arms)";
            case 4 -> "4-Day Upper/Lower V-Taper Split";
            default -> req.daysPerWeek() + "-Day V-Taper Hypertrophy & Conditioning Split";
        };

        List<String> priority = List.of(
                "Lat Pulldown / Pull-ups (Back Width)",
                "Lateral Raises (Side Delt Cap)",
                "Seated / Cable Row (Mid-Back Thickness)",
                "Face Pulls (Rear Delts & Posture)"
        );

        return new PlanResponse(
                Math.round(bmr * 10.0) / 10.0,
                Math.round(maintenance * 10.0) / 10.0,
                new MacroTargets(roundedKcal, proteinG, carbsG, fatG, fibreG),
                split,
                priority,
                Instant.now()
        );
    }
}
