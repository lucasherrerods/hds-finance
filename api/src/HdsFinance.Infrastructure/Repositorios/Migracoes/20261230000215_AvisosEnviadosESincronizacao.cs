using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HdsFinance.Infrastructure.Repositorios.Migracoes
{
    /// <inheritdoc />
    public partial class AvisosEnviadosESincronizacao : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "AvisosEnviados",
                columns: table => new
                {
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Tipo = table.Column<string>(type: "text", nullable: false),
                    Dia = table.Column<DateOnly>(type: "date", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_AvisosEnviados", x => new { x.UsuarioId, x.Tipo });
                });

            migrationBuilder.CreateTable(
                name: "Sincronizacoes",
                columns: table => new
                {
                    UsuarioId = table.Column<Guid>(type: "uuid", nullable: false),
                    Inicio = table.Column<DateOnly>(type: "date", nullable: false),
                    TentativaEm = table.Column<long>(type: "bigint", nullable: true),
                    SucessoEm = table.Column<long>(type: "bigint", nullable: true),
                    Ate = table.Column<DateOnly>(type: "date", nullable: true),
                    BancoLidoEm = table.Column<long>(type: "bigint", nullable: true),
                    VenceEm = table.Column<long>(type: "bigint", nullable: true),
                    Problema = table.Column<string>(type: "text", nullable: true),
                    FaturaQueNaoFechou = table.Column<DateOnly>(type: "date", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Sincronizacoes", x => x.UsuarioId);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "AvisosEnviados");

            migrationBuilder.DropTable(
                name: "Sincronizacoes");
        }
    }
}
