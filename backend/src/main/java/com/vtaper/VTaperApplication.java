package com.vtaper;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class VTaperApplication {
    public static void main(String[] args) {
        SpringApplication.run(VTaperApplication.class, args);
    }
}
