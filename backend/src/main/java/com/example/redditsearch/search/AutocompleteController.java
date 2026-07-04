package com.example.redditsearch.search;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
@CrossOrigin(origins = "*") // Allow React frontend to consume endpoints
@Slf4j
public class AutocompleteController {

    private final SearchService searchService;

    @GetMapping("/autocomplete")
    public ResponseEntity<List<String>> autocomplete(@RequestParam("prefix") String prefix) {
        try {
            List<String> suggestions = searchService.autocomplete(prefix);
            return ResponseEntity.ok(suggestions);
        } catch (Exception e) {
            log.error("Autocomplete failed for prefix: {}", prefix, e);
            return ResponseEntity.internalServerError().build();
        }
    }
}

