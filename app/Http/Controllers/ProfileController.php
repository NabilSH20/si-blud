<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class ProfileController extends Controller
{
    /**
     * Redirect to the user's role dashboard to open ProfileSettingsModal.
     */
    public function edit(Request $request): RedirectResponse
    {
        $role = $request->user()?->role;
        $dashboardRoute = match ($role) {
            'super_admin' => 'superadmin.dashboard',
            'admin' => 'admin.dashboard',
            'perencanaan' => 'perencanaan.dashboard',
            'keuangan' => 'keuangan.dashboard',
            default => 'divisi.dashboard',
        };

        return redirect()->route($dashboardRoute, ['profile' => 'true']);
    }

    /**
     * Update the user's profile information and avatar.
     */
    public function update(Request $request): RedirectResponse
    {
        /** @var User $user */
        $user = $request->user();

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($user->id),
            ],
            'avatar' => ['nullable', 'image', 'mimes:jpeg,png,jpg,webp', 'max:2048'],
        ]);

        $before = [
            'name' => $user->name,
            'email' => $user->email,
            'has_avatar' => (bool) $user->avatar,
        ];

        $hasNewAvatar = $request->hasFile('avatar');

        if ($hasNewAvatar) {
            if ($user->avatar && Storage::disk('public')->exists($user->avatar)) {
                Storage::disk('public')->delete($user->avatar);
            }

            $path = $request->file('avatar')->store('avatars', 'public');
            $user->avatar = $path;
        }

        $user->name = $validated['name'];

        if ($user->email !== $validated['email']) {
            $user->email = $validated['email'];
            $user->email_verified_at = null;
        }

        $user->save();

        AuditLogService::log(
            'PROFILE',
            'UPDATE_PROFILE',
            "Pengguna {$user->name} ({$user->role}) memperbarui profil akun",
            $before,
            [
                'name' => $user->name,
                'email' => $user->email,
                'avatar_updated' => $hasNewAvatar,
            ]
        );

        return redirect()->back(fallback: route('profile.edit'))->with('success', 'Profil dan foto akun berhasil diperbarui.');
    }

    /**
     * Update the user's password.
     */
    public function updatePassword(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', Password::defaults(), 'confirmed'],
        ]);

        $request->user()->update([
            'password' => Hash::make($validated['password']),
        ]);

        $user = $request->user();
        AuditLogService::log(
            'PROFILE',
            'UPDATE_PASSWORD',
            "Pengguna {$user->name} ({$user->role}) mengubah kata sandi akunnya"
        );

        return back()->with('success', 'Kata sandi berhasil diperbarui.');
    }
}
