package dev.dcf;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import java.io.IOException;
import java.util.*;
import static dev.dcf.Valuation.*;

@SpringBootApplication
@RestController
@RequestMapping("/api")
public class Application {
    public static void main(String[] args) {
        SpringApplication.run(Application.class, args);
    }

    private final JdbcTemplate db;
    private final ObjectMapper json;

    public Application(JdbcTemplate db, ObjectMapper json) {
        this.db = db;
        this.json = json;
    }

    @PostMapping("/calculate")
    public Report preview(@RequestBody Inputs inputs) {
        return calculate(inputs);
    }

    @PostMapping("/reports")
    public Report save(@RequestBody Inputs inputs) throws IOException {
        Report result = calculate(inputs);
        db.update("INSERT INTO reports(payload) VALUES (?)", json.writeValueAsString(inputs));
        return result;
    }

    record Saved(long id, Inputs inputs) {}

    @GetMapping("/reports")
    public List<Saved> recent() throws IOException {
        List<Saved> rows = new ArrayList<>();
        for (var row : db.queryForList("SELECT id, payload FROM reports ORDER BY id DESC LIMIT 30")) {
            rows.add(new Saved(((Number)row.get("id")).longValue(),
                     json.readValue((String)row.get("payload"), Inputs.class)));
        }
        return rows;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(org.springframework.http.HttpStatus.BAD_REQUEST)
    public Map<String,String> invalid(IllegalArgumentException error) {
        return Map.of("message", error.getMessage());
    }
}
