<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RequisitionDetail extends Model
{
    protected $fillable = [
        'requisition_id',
        'item_id',
        'item_name',
        'unit_type',
        'specification',
        'is_new_item',
        'item_validation_status',
        'quantity_requested',
        'quantity_approved',
        'unit_price',
        'original_unit_price',
        'is_price_updated',
        'price_validation_status',
        'exceeds_ssh',
        'subtotal',
    ];

    protected function casts(): array
    {
        return [
            'unit_price' => 'decimal:2',
            'original_unit_price' => 'decimal:2',
            'subtotal' => 'decimal:2',
            'is_new_item' => 'boolean',
            'is_price_updated' => 'boolean',
            'exceeds_ssh' => 'boolean',
        ];
    }

    public function requisition(): BelongsTo
    {
        return $this->belongsTo(Requisition::class);
    }

    public function item(): BelongsTo
    {
        return $this->belongsTo(Item::class);
    }
}
