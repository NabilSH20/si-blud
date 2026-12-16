<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('requisition_details', function (Blueprint $table) {
            $table->id();
            $table->foreignId('requisition_id')->constrained('requisitions')->cascadeOnDelete();
            $table->foreignId('item_id')->nullable()->constrained('items')->nullOnDelete();
            $table->string('item_name')->nullable();
            $table->string('unit_type')->nullable();
            $table->text('specification')->nullable();
            $table->boolean('is_new_item')->default(false);
            $table->string('item_validation_status', 30)->nullable();
            $table->integer('quantity_requested');
            $table->integer('quantity_approved')->nullable();
            $table->decimal('unit_price', 18, 2)->default(0);
            $table->decimal('original_unit_price', 18, 2)->nullable();
            $table->boolean('is_price_updated')->default(false);
            $table->string('price_validation_status', 30)->default('NONE');
            $table->boolean('exceeds_ssh')->default(false);
            $table->decimal('subtotal', 18, 2)->default(0);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('requisition_details');
    }
};
