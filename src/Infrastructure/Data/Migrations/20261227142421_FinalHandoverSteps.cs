using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Canon.Projects.Infrastructure.Data.Migrations;

/// <inheritdoc />
public partial class _20261227142421_FinalHandoverSteps : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "DeskNotes",
            table: "Sites",
            type: "TEXT",
            maxLength: 300,
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "ElectricityDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "TrainingCertificateOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        // The electricity is a new part of the preparation: a site already finished is not taken back for it.
        migrationBuilder.Sql("UPDATE Sites SET ElectricityDoneOn = SiteFinishedOn WHERE SiteFinishedOn IS NOT NULL;");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "DeskNotes",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "ElectricityDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "TrainingCertificateOn",
            table: "Sites");
    }
}
