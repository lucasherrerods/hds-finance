using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HdsFinance.Infrastructure.Repositorios.Migracoes
{
    /// <inheritdoc />
    public partial class ContasDoGoogle : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Transacoes_Chave",
                table: "Transacoes");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Recorrentes",
                table: "Recorrentes");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Orcamentos",
                table: "Orcamentos");

            migrationBuilder.DropPrimaryKey(
                name: "PK_MesesEnviados",
                table: "MesesEnviados");

            migrationBuilder.DropPrimaryKey(
                name: "PK_CategoriasAprendidas",
                table: "CategoriasAprendidas");

            migrationBuilder.AddColumn<Guid>(
                name: "UsuarioId",
                table: "Transacoes",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "UsuarioId",
                table: "TokensDoAtalho",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "UsuarioId",
                table: "Recorrentes",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "UsuarioId",
                table: "Orcamentos",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "UsuarioId",
                table: "MesesEnviados",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "UsuarioId",
                table: "Extratos",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<Guid>(
                name: "UsuarioId",
                table: "CategoriasAprendidas",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddPrimaryKey(
                name: "PK_Recorrentes",
                table: "Recorrentes",
                columns: new[] { "UsuarioId", "Chave" });

            migrationBuilder.AddPrimaryKey(
                name: "PK_Orcamentos",
                table: "Orcamentos",
                columns: new[] { "UsuarioId", "Grupo" });

            migrationBuilder.AddPrimaryKey(
                name: "PK_MesesEnviados",
                table: "MesesEnviados",
                columns: new[] { "UsuarioId", "Ano", "Mes" });

            migrationBuilder.AddPrimaryKey(
                name: "PK_CategoriasAprendidas",
                table: "CategoriasAprendidas",
                columns: new[] { "UsuarioId", "Chave" });

            migrationBuilder.CreateTable(
                name: "Usuarios",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    GoogleId = table.Column<string>(type: "text", nullable: false),
                    Email = table.Column<string>(type: "text", nullable: false),
                    Nome = table.Column<string>(type: "text", nullable: false),
                    Foto = table.Column<string>(type: "text", nullable: true),
                    CriadoEm = table.Column<long>(type: "bigint", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Usuarios", x => x.Id);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Transacoes_UsuarioId_Chave",
                table: "Transacoes",
                columns: new[] { "UsuarioId", "Chave" },
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_TokensDoAtalho_UsuarioId",
                table: "TokensDoAtalho",
                column: "UsuarioId");

            migrationBuilder.CreateIndex(
                name: "IX_Extratos_UsuarioId",
                table: "Extratos",
                column: "UsuarioId");

            migrationBuilder.CreateIndex(
                name: "IX_Usuarios_Email",
                table: "Usuarios",
                column: "Email");

            migrationBuilder.CreateIndex(
                name: "IX_Usuarios_GoogleId",
                table: "Usuarios",
                column: "GoogleId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Usuarios");

            migrationBuilder.DropIndex(
                name: "IX_Transacoes_UsuarioId_Chave",
                table: "Transacoes");

            migrationBuilder.DropIndex(
                name: "IX_TokensDoAtalho_UsuarioId",
                table: "TokensDoAtalho");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Recorrentes",
                table: "Recorrentes");

            migrationBuilder.DropPrimaryKey(
                name: "PK_Orcamentos",
                table: "Orcamentos");

            migrationBuilder.DropPrimaryKey(
                name: "PK_MesesEnviados",
                table: "MesesEnviados");

            migrationBuilder.DropIndex(
                name: "IX_Extratos_UsuarioId",
                table: "Extratos");

            migrationBuilder.DropPrimaryKey(
                name: "PK_CategoriasAprendidas",
                table: "CategoriasAprendidas");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "Transacoes");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "TokensDoAtalho");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "Recorrentes");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "Orcamentos");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "MesesEnviados");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "Extratos");

            migrationBuilder.DropColumn(
                name: "UsuarioId",
                table: "CategoriasAprendidas");

            migrationBuilder.AddPrimaryKey(
                name: "PK_Recorrentes",
                table: "Recorrentes",
                column: "Chave");

            migrationBuilder.AddPrimaryKey(
                name: "PK_Orcamentos",
                table: "Orcamentos",
                column: "Grupo");

            migrationBuilder.AddPrimaryKey(
                name: "PK_MesesEnviados",
                table: "MesesEnviados",
                columns: new[] { "Ano", "Mes" });

            migrationBuilder.AddPrimaryKey(
                name: "PK_CategoriasAprendidas",
                table: "CategoriasAprendidas",
                column: "Chave");

            migrationBuilder.CreateIndex(
                name: "IX_Transacoes_Chave",
                table: "Transacoes",
                column: "Chave",
                unique: true);
        }
    }
}
