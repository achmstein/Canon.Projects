using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Canon.Projects.Infrastructure.Data.Migrations;

/// <inheritdoc />
public partial class _20261223150129_InspectionAndPreparation : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.AddColumn<string>(
            name: "AcCondition",
            table: "Sites",
            type: "TEXT",
            maxLength: 20,
            nullable: false,
            defaultValue: "NotChecked");

        migrationBuilder.AddColumn<DateOnly>(
            name: "DeliveredOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "DeviceEnteredOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "EarthCable",
            table: "Sites",
            type: "TEXT",
            maxLength: 20,
            nullable: false,
            defaultValue: "NotChecked");

        migrationBuilder.AddColumn<DateOnly>(
            name: "EpoxyDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "InspectedOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "InspectionNotes",
            table: "Sites",
            type: "TEXT",
            maxLength: 1000,
            nullable: true);

        migrationBuilder.AddColumn<DateOnly>(
            name: "LeadGlassDoneOn",
            table: "Sites",
            type: "TEXT",
            nullable: true);

        migrationBuilder.AddColumn<string>(
            name: "PowerCable",
            table: "Sites",
            type: "TEXT",
            maxLength: 20,
            nullable: false,
            defaultValue: "NotChecked");

        migrationBuilder.AddColumn<bool>(
            name: "PreparationWaived",
            table: "Sites",
            type: "INTEGER",
            nullable: false,
            defaultValue: false);

        // Sites with a cheque asked for, installed or handed over are past their preparation: neither it
        // nor the inspection is asked of them.
        migrationBuilder.Sql("UPDATE Sites SET PreparationWaived = 1 WHERE IsDelivered = 1 OR InstalledOn IS NOT NULL OR Payment60_Status <> 'NotRequested' OR Payment80_Status <> 'NotRequested' OR Payment90_Status <> 'NotRequested' OR Payment100_Status <> 'NotRequested';");
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropColumn(
            name: "AcCondition",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "DeliveredOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "DeviceEnteredOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "EarthCable",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "EpoxyDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "InspectedOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "InspectionNotes",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "LeadGlassDoneOn",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "PowerCable",
            table: "Sites");

        migrationBuilder.DropColumn(
            name: "PreparationWaived",
            table: "Sites");
    }
}
