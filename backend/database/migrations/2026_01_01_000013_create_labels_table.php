<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('labels', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->string('name');
            $table->string('color')->default('#64748b');
            $table->timestamps();
        });

        Schema::create('contact_label', function (Blueprint $table) {
            $table->ulid('id')->primary();
            $table->foreignUlid('contact_id')->constrained('contacts')->cascadeOnDelete();
            $table->foreignUlid('label_id')->constrained('labels')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['contact_id', 'label_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('contact_label');
        Schema::dropIfExists('labels');
    }
};
