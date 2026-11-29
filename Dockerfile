# syntax=docker/dockerfile:1

# ---- 1. Build the React frontend -------------------------------------------
FROM node:24-alpine AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
RUN npm ci --no-fund --no-audit
COPY frontend/ ./
RUN npm run build

# ---- 2. Build the Spring Boot jar, with the frontend as static resources ----
FROM maven:3.9-eclipse-temurin-25 AS backend
WORKDIR /app
COPY pom.xml ./
RUN mvn -B -q dependency:go-offline
COPY src/ src/
COPY --from=frontend /frontend/dist/ src/main/resources/static/
RUN mvn -B -q -DskipTests package

# ---- 3. Runtime --------------------------------------------------------------
FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 10001 app
COPY --from=backend /app/target/url-shortener-sb-0.0.1-SNAPSHOT.jar app.jar
USER app
# Tuned for small free-tier instances (512 MB): bounded heap, low-overhead GC, faster startup.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=70 -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xss512k"
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
