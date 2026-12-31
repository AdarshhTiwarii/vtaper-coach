FROM maven:3.9.9-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B package -DskipTests

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S vtaper && adduser -S vtaper -G vtaper
COPY --from=build /app/target/*.jar app.jar
USER vtaper
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD sh -c 'wget -qO- "http://localhost:${PORT:-8080}/api/health" || exit 1'
ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
