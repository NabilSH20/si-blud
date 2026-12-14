<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Unit;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class UnitController extends Controller
{
    /**
     * Store a newly created unit in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        abort_unless(in_array(Auth::user()?->role, ['admin', 'super_admin']), 403, 'Akses ditolak.');

        $validated = $request->validate([
            'division_id' => ['required', 'exists:divisions,id'],
            'unit_code' => ['required', 'string', 'max:255', Rule::unique('units', 'unit_code')],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ], [
            'division_id.required' => 'Pilih Bagian / Divisi Induk terlebih dahulu.',
            'division_id.exists' => 'Divisi yang dipilih tidak valid.',
            'unit_code.required' => 'Kode Unit wajib diisi.',
            'unit_code.unique' => 'Kode Unit sudah digunakan oleh unit lain.',
            'name.required' => 'Nama Unit Kerja / Instalasi wajib diisi.',
        ]);

        $validated['unit_code'] = strtoupper(trim($validated['unit_code']));

        $unit = Unit::create($validated);

        AuditLogService::log(
            'ORGANIZATIONS',
            'CREATE_UNIT',
            "Menambahkan unit kerja baru: {$unit->name} ({$unit->unit_code})",
            null,
            $unit->only(['id', 'division_id', 'unit_code', 'name'])
        );

        return redirect()
            ->route('divisions.index', ['tab' => 'units'])
            ->with('success', 'Unit Kerja "'.$validated['name'].'" berhasil ditambahkan.');
    }

    /**
     * Update the specified unit in storage.
     */
    public function update(Request $request, Unit $unit): RedirectResponse
    {
        abort_unless(in_array(Auth::user()?->role, ['admin', 'super_admin']), 403, 'Akses ditolak.');

        $validated = $request->validate([
            'division_id' => ['required', 'exists:divisions,id'],
            'unit_code' => [
                'required',
                'string',
                'max:255',
                Rule::unique('units', 'unit_code')->ignore($unit->id),
            ],
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ], [
            'division_id.required' => 'Pilih Bagian / Divisi Induk terlebih dahulu.',
            'division_id.exists' => 'Divisi yang dipilih tidak valid.',
            'unit_code.required' => 'Kode Unit wajib diisi.',
            'unit_code.unique' => 'Kode Unit sudah digunakan oleh unit lain.',
            'name.required' => 'Nama Unit Kerja / Instalasi wajib diisi.',
        ]);

        $validated['unit_code'] = strtoupper(trim($validated['unit_code']));
        $before = $unit->only(['id', 'division_id', 'unit_code', 'name']);

        DB::transaction(function () use ($unit, $validated, $before) {
            $unit->update($validated);

            if ((int) $before['division_id'] !== (int) $unit->division_id) {
                User::where('unit_id', $unit->id)->update([
                    'division_id' => $unit->division_id,
                ]);
            }
        });

        AuditLogService::log(
            'ORGANIZATIONS',
            'UPDATE_UNIT',
            "Memperbarui data unit kerja: {$unit->name} ({$unit->unit_code})",
            $before,
            $unit->only(['id', 'division_id', 'unit_code', 'name'])
        );

        return redirect()
            ->route('divisions.index', ['tab' => 'units'])
            ->with('success', 'Unit Kerja "'.$unit->name.'" berhasil diperbarui.');
    }

    /**
     * Remove the specified unit from storage.
     */
    public function destroy(Unit $unit): RedirectResponse
    {
        abort_unless(in_array(Auth::user()?->role, ['admin', 'super_admin']), 403, 'Akses ditolak.');

        if ($unit->users()->exists()) {
            return back()->with('error', 'Unit Kerja "'.$unit->name.'" tidak dapat dihapus karena masih memiliki pengguna/staf terdaftar.');
        }

        if ($unit->requisitions()->exists()) {
            return back()->with('error', 'Unit Kerja "'.$unit->name.'" tidak dapat dihapus karena memiliki riwayat usulan belanja.');
        }

        $name = $unit->name;
        $before = $unit->only(['id', 'division_id', 'unit_code', 'name']);
        $unit->delete();

        AuditLogService::log(
            'ORGANIZATIONS',
            'DELETE_UNIT',
            "Menghapus unit kerja: {$name} ({$before['unit_code']})",
            $before
        );

        return redirect()
            ->route('divisions.index', ['tab' => 'units'])
            ->with('success', 'Unit Kerja "'.$name.'" berhasil dihapus.');
    }
}
