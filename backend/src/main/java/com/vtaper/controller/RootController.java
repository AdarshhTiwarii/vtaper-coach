package com.vtaper.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Redirects bare root URL to interactive Swagger UI for clean live API demos.
 */
@Controller
public class RootController {
    @GetMapping("/")
    public String root() {
        return "redirect:/swagger-ui.html";
    }
}
