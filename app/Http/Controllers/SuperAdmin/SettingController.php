<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class SettingController extends Controller
{
    public const ALLOWED_KEYS = [
        'hospital_name',
        'hospital_address',
        'hospital_phone',
        'hospital_email',
        'hospital_website',
        'city_name',
        'director_name',
        'director_nip',
        'director_title',
        'planning_head_name',
        'planning_head_nip',
        'planning_head_title',
        'treasurer_name',
        'treasurer_nip',
        'treasurer_title',
    ];

    /**
     * Display the system settings page.
     */
    public function index(): Response
    {
        $settings = SystemSetting::with('updatedByUser:id,name')
            ->orderBy('group_name')
            ->orderBy('id')
            ->get();

        $grouped = $settings->groupBy('group_name');

        return Inertia::render('SuperAdmin/Settings/Index', [
            'settings' => $settings,
            'grouped_settings' => $grouped,
            'success' => session('success'),
        ]);
    }

    /**
     * Update system settings.
     */
    public function update(Request $request): RedirectResponse
    {
        $settingsInput = $request->input('settings', $request->except(['_token', '_method', 'emergency_reason']));

        if (! is_array($settingsInput) || empty($settingsInput)) {
            return back()->with('error', 'Tidak ada data pengaturan yang dikirim.');
        }

        $allowedKeys = array_values(array_unique(array_merge(
            self::ALLOWED_KEYS,
            SystemSetting::pluck('key_name')->all()
        )));

        $unknownKeys = array_diff(array_keys($settingsInput), $allowedKeys);
        if (! empty($unknownKeys)) {
            throw ValidationException::withMessages([
                'settings' => 'Terdapat kunci pengaturan yang tidak diizinkan: '.implode(', ', $unknownKeys),
            ]);
        }

        Validator::make(
            ['settings' => $settingsInput],
            ['settings.*' => ['nullable', 'string', 'max:1000']]
        )->validate();

        $before = SystemSetting::pluck('value', 'key_name')->toArray();

        foreach ($settingsInput as $key => $value) {
            SystemSetting::set($key, $value !== null ? (string) $value : '', Auth::id());
        }

        $after = SystemSetting::pluck('value', 'key_name')->toArray();

        AuditLogService::log(
            'SETTINGS',
            'SETTING_UPDATE',
            'Super Admin memperbarui konfigurasi dokumen cetak & pejabat penandatangan',
            $before,
            $after
        );

        return back()->with('success', 'Pengaturan sistem & dokumen cetak berhasil disimpan.');
    }
}
