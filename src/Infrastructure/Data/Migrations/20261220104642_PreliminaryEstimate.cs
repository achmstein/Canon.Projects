using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Canon.Projects.Infrastructure.Data.Migrations;

/// <inheritdoc />
public partial class _20261220104642_PreliminaryEstimate : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        // The app no longer has Sites.Hospital (the site's name is the hospital). The column is left in
        // place, unused, so the names already entered are not lost.
        migrationBuilder.AddColumn<decimal>(
            name: "PreliminaryEstimate",
            table: "Sites",
            type: "TEXT",
            nullable: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "PreliminaryEstimate",
            table: "Sites");
    }
}
