package br.com.caixa;

import java.math.BigDecimal;
import jakarta.persistence.*;

@Entity
public class Lancamento {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    public Long id;
    public String descricao;
    public String tipo;
    public BigDecimal valor;
    // AAAA-MM-DD, no mesmo formato da API Node.
    public String data;
}
