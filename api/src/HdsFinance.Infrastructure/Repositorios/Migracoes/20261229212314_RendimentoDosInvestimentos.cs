using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace HdsFinance.Infrastructure.Repositorios.Migracoes
{
    /// <inheritdoc />
    public partial class RendimentoDosInvestimentos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Aplicado",
                table: "AtivosNaB3",
                type: "character varying(64)",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "Emissao",
                table: "AtivosNaB3",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CustosInformados",
                columns: table => new
                {
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Chave = table.Column<string>(type: "text", nullable: false),
                    Valor = table.Column<string>(type: "character varying(64)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CustosInformados", x => new { x.UsuarioId, x.Chave });
                });

            migrationBuilder.CreateTable(
                name: "Negociacoes",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Data = table.Column<DateOnly>(type: "date", nullable: false),
                    Codigo = table.Column<string>(type: "text", nullable: false),
                    Quantidade = table.Column<string>(type: "character varying(64)", nullable: false),
                    Preco = table.Column<string>(type: "character varying(64)", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Negociacoes", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Negociacoes_UsuarioId",
                table: "Negociacoes",
                column: "UsuarioId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CustosInformados");

            migrationBuilder.DropTable(
                name: "Negociacoes");

            migrationBuilder.DropColumn(
                name: "Aplicado",
                table: "AtivosNaB3");

            migrationBuilder.DropColumn(
                name: "Emissao",
                table: "AtivosNaB3");
        }
    }
}
