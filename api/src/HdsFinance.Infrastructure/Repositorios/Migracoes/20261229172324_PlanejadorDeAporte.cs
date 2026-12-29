using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace HdsFinance.Infrastructure.Repositorios.Migracoes
{
    /// <inheritdoc />
    public partial class PlanejadorDeAporte : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "ExplicarAporte",
                table: "Preferencias",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<string>(
                name: "Links",
                table: "Objetivos",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<int>(
                name: "PercentualDaRendaFixa",
                table: "Objetivos",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Titulos",
                table: "Objetivos",
                type: "text",
                nullable: false,
                defaultValue: "[]");

            migrationBuilder.AddColumn<string>(
                name: "Titulo",
                table: "AtivosNaB3",
                type: "text",
                nullable: true);

            migrationBuilder.AddColumn<DateOnly>(
                name: "Vencimento",
                table: "AtivosNaB3",
                type: "date",
                nullable: true);

            migrationBuilder.CreateTable(
                name: "AportesConfigurados",
                columns: table => new
                {
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Percentual = table.Column<string>(type: "character varying(64)", nullable: false),
                    Metas = table.Column<string>(type: "text", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AportesConfigurados", x => x.UsuarioId);
                });

            migrationBuilder.CreateTable(
                name: "PlanosDeAporte",
                columns: table => new
                {
                    Id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Data = table.Column<DateOnly>(type: "date", nullable: false),
                    Aporte = table.Column<string>(type: "character varying(64)", nullable: false),
                    Motivo = table.Column<string>(type: "text", nullable: false),
                    Itens = table.Column<string>(type: "text", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PlanosDeAporte", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_PlanosDeAporte_UsuarioId",
                table: "PlanosDeAporte",
                column: "UsuarioId");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AportesConfigurados");

            migrationBuilder.DropTable(
                name: "PlanosDeAporte");

            migrationBuilder.DropColumn(
                name: "ExplicarAporte",
                table: "Preferencias");

            migrationBuilder.DropColumn(
                name: "Links",
                table: "Objetivos");

            migrationBuilder.DropColumn(
                name: "PercentualDaRendaFixa",
                table: "Objetivos");

            migrationBuilder.DropColumn(
                name: "Titulos",
                table: "Objetivos");

            migrationBuilder.DropColumn(
                name: "Titulo",
                table: "AtivosNaB3");

            migrationBuilder.DropColumn(
                name: "Vencimento",
                table: "AtivosNaB3");
        }
    }
}
