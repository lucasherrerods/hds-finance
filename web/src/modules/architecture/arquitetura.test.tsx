import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Arquitetura } from "./Arquitetura";
import { pecasDoModo } from "./pecas";

describe("pecasDoModo", () => {
  it("a demonstração não tem banco nem e-mail", () => {
    const nomes = pecasDoModo("demonstracao").map((p) => p.nome);
    expect(nomes).toContain("RepositorioEmMemoria");
    expect(nomes).not.toContain("RepositorioPostgres");
    expect(nomes).not.toContain("IEnvioDeEmail");
  });
});

const camadaAtual = () => screen.getByRole("heading", { level: 2 });

describe("Arquitetura", () => {
  it("começa no centro e anda pelas camadas, dando a volta", () => {
    render(<Arquitetura />);

    expect(camadaAtual()).toHaveTextContent("O centro");
    fireEvent.click(screen.getByRole("button", { name: "Próxima camada" }));
    expect(camadaAtual()).toHaveTextContent("Portas");
    fireEvent.click(screen.getByRole("button", { name: "Camada anterior" }));
    fireEvent.click(screen.getByRole("button", { name: "Camada anterior" }));
    fireEvent.click(screen.getByRole("button", { name: "Camada anterior" }));
    expect(camadaAtual()).toHaveTextContent("Adaptadores");
  });

  it("trocar de modo mostra quais peças entram", () => {
    render(<Arquitetura />);
    fireEvent.click(screen.getByRole("button", { name: "Adaptadores" }));

    expect(
      screen.getByRole("button", {
        name: "RepositorioPostgres (não entra neste modo)",
      }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Conta/ }));
    expect(
      screen.getByRole("button", { name: "RepositorioPostgres" }),
    ).toBeInTheDocument();
  });

  it("clicar numa peça mostra o que ela faz e o link do código", () => {
    render(<Arquitetura />);
    fireEvent.click(screen.getByRole("button", { name: "Adaptadores" }));

    fireEvent.click(
      screen.getByRole("button", { name: "LeitorOfx e LeitorCsv" }),
    );
    expect(
      screen.getByRole("heading", { level: 3, name: "LeitorOfx e LeitorCsv" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /ver o código/i })).toHaveAttribute(
      "href",
      "https://github.com/lucasherrerods/hds-finance/tree/main/api/src/HdsFinance.Infrastructure/Extratos",
    );
  });
});
