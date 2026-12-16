<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

class CreateAdminCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'app:create-admin {--super-admin : Create a Super Admin account instead of a standard Admin account}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Create an initial Admin or Super Admin account for production';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $isSuperAdmin = (bool) $this->option('super-admin');
        $role = $isSuperAdmin ? 'super_admin' : 'admin';
        $roleLabel = $isSuperAdmin ? 'Super Admin' : 'Admin';

        $this->info("Creating an initial {$roleLabel} account.");

        $name = $this->ask('Name');
        $email = $this->ask('Email');
        $nip = $this->ask('NIP');
        $password = $this->secret('Password');
        $passwordConfirmation = $this->secret('Confirm Password');

        if ($password !== $passwordConfirmation) {
            $this->error('Passwords do not match.');

            return 1;
        }

        $validator = Validator::make([
            'name' => $name,
            'email' => $email,
            'nip' => $nip,
            'password' => $password,
        ], [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'nip' => 'required|string|max:255|unique:users',
            'password' => ['required', Password::min(10)->letters()->mixedCase()->numbers()],
        ]);

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->error($error);
            }

            return 1;
        }

        User::create([
            'name' => $name,
            'email' => $email,
            'nip' => $nip,
            'password' => Hash::make($password),
            'role' => $role,
            'is_active' => true,
        ]);

        $this->info("{$roleLabel} account created successfully.");

        return 0;
    }
}
