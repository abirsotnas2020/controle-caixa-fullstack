package br.com.caixa;

import com.fasterxml.jackson.databind.JsonNode;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.config.annotation.*;

@SpringBootApplication
public class CaixaApplication implements WebMvcConfigurer {
    public static void main(String[] args) {
        SpringApplication.run(CaixaApplication.class, args);
    }

    @Override
    public void addCorsMappings(CorsRegistry registry) {
        registry.addMapping("/api/**")
            .allowedOrigins("*")
            .allowedMethods("GET", "POST", "PUT", "DELETE", "OPTIONS")
            .allowedHeaders("Content-Type");
    }
}

@RestController
@RequestMapping("/api")
class CaixaController {
    private final LancamentoRepository repo;

    CaixaController(LancamentoRepository repo) { this.repo = repo; }

    private ResponseEntity<Map<String, String>> error(int status, String msg) {
        return ResponseEntity.status(status).body(Map.of("erro", msg));
    }
    private ResponseEntity<Map<String, String>> missing() {
        return error(404, "Lançamento não encontrado.");
    }
    private ResponseEntity<Map<String, String>> invalid() {
        return error(400, "Dados inválidos. Informe descrição, tipo, valor maior que zero e data válida.");
    }

    private Lancamento find(String id) {
        try {
            long n = Long.parseLong(id);
            if (!Long.toString(n).equals(id)) return null;
            return repo.findById(n).orElse(null);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private boolean fill(Lancamento l, JsonNode b) {
        if (b == null || !b.isObject()) return false;
        JsonNode desc = b.path("descricao"), tipo = b.path("tipo");
        JsonNode valor = b.path("valor"), data = b.path("data");
        if (!desc.isTextual() || desc.asText().trim().isEmpty() || desc.asText().trim().length() > 120) return false;
        if (!tipo.isTextual() || !(tipo.asText().equals("entrada") || tipo.asText().equals("saida"))) return false;
        if (!valor.isNumber()) return false;
        BigDecimal v = valor.decimalValue();
        if (v.compareTo(new BigDecimal("1000000000")) > 0) return false;
        v = v.setScale(2, RoundingMode.HALF_UP);
        if (v.signum() <= 0) return false;
        if (!data.isTextual() || !data.asText().matches("\\d{4}-\\d{2}-\\d{2}") || data.asText().startsWith("0000")) return false;
        try {
            LocalDate.parse(data.asText());
        } catch (Exception e) {
            return false;
        }
        l.descricao = desc.asText().trim();
        l.tipo = tipo.asText();
        l.valor = v;
        l.data = data.asText();
        return true;
    }

    @GetMapping("/lancamentos")
    public List<Lancamento> list() {
        List<Lancamento> list = repo.findAll(Sort.by(Sort.Direction.DESC, "data", "id"));
        return list;
    }

    @GetMapping("/lancamentos/{id}")
    public ResponseEntity<?> get(@PathVariable String id) {
        Lancamento l = find(id);
        return l == null ? missing() : ResponseEntity.ok(l);
    }

    @PostMapping("/lancamentos")
    public ResponseEntity<?> create(@RequestBody(required = false) JsonNode body) {
        Lancamento l = new Lancamento();
        if (!fill(l, body)) return invalid();
        return ResponseEntity.status(201).body(repo.save(l));
    }

    @PutMapping("/lancamentos/{id}")
    public ResponseEntity<?> update(@PathVariable String id, @RequestBody(required = false) JsonNode body) {
        Lancamento l = find(id);
        if (l == null) return missing();
        if (!fill(l, body)) return invalid();
        return ResponseEntity.ok(repo.save(l));
    }

    @DeleteMapping("/lancamentos/{id}")
    public ResponseEntity<?> delete(@PathVariable String id) {
        Lancamento l = find(id);
        if (l == null) return missing();
        repo.delete(l);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/resumo")
    public ResponseEntity<?> summary(@RequestParam(required = false) String mes) {
        if (mes == null || !mes.matches("\\d{4}-(0[1-9]|1[0-2])")) {
            return error(400, "Informe o mês no formato AAAA-MM.");
        }
        BigDecimal entradas = BigDecimal.ZERO.setScale(2), saidas = BigDecimal.ZERO.setScale(2);
        for (Lancamento l : repo.findAll()) {
            if (!l.data.startsWith(mes + "-")) continue;
            if (l.tipo.equals("entrada")) entradas = entradas.add(l.valor);
            else saidas = saidas.add(l.valor);
        }
        return ResponseEntity.ok(Map.of(
            "mes", mes, "entradas", entradas, "saidas", saidas, "saldo", entradas.subtract(saidas)));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<?> badBody(HttpMessageNotReadableException e) {
        return error(400, "Requisição inválida.");
    }
}
