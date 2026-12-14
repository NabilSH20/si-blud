<?php

namespace Tests\Feature;

use App\Models\Budget;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class BudgetReportTest extends TestCase
{
    use RefreshDatabase;

    public function test_keuangan_can_view_budget_realization_report(): void
    {
        $keuangan = User::factory()->create(['role' => 'keuangan']);

        Budget::create([
            'account_code' => '5',
            'account_name' => 'Belanja Bahan Medis Habis Pakai',
            'period_year' => 2026,
            'total_budget' => 50000000,
            'remaining_budget' => 35000000,
        ]);

        $response = $this->actingAs($keuangan)->get(route('reports.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Keuangan/Reports/Index')
            ->has('budgets', 1)
            ->where('budgets.0.total_budget', 50000000)
            ->where('budgets.0.total_spent', 15000000)
            ->where('budgets.0.remaining_budget', 35000000)
            ->where('budgets.0.percentage', 30)
            ->where('summary.total_initial', 50000000)
            ->where('summary.total_spent', 15000000)
            ->where('summary.total_remaining', 35000000)
            ->where('summary.overall_percentage', 30)
        );
    }

    public function test_keuangan_can_view_printable_budget_realization_report(): void
    {
        $keuangan = User::factory()->create(['role' => 'keuangan']);

        Budget::create([
            'account_code' => '5',
            'account_name' => 'Belanja Alat Tulis Kantor',
            'period_year' => 2026,
            'total_budget' => 20000000,
            'remaining_budget' => 12000000,
        ]);

        $response = $this->actingAs($keuangan)->get(route('reports.print'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Shared/PrintReport')
            ->has('budgets', 1)
            ->where('budgets.0.total_spent', 8000000)
            ->has('summary')
        );
    }

    public function test_guest_cannot_access_reports(): void
    {
        $response = $this->get(route('reports.index'));
        $response->assertRedirect(route('login'));
    }

    public function test_budget_report_filter_operasi_includes_operasional_and_natural_sort(): void
    {
        $keuangan = User::factory()->create(['role' => 'keuangan']);
        session(['active_year' => 2026]);

        Budget::create([
            'account_code' => '1.1.10',
            'account_name' => 'Belanja Operasional 10',
            'kategori_belanja' => 'Operasional',
            'period_year' => 2026,
            'total_budget' => 20000000,
            'remaining_budget' => 15000000,
        ]);

        Budget::create([
            'account_code' => '1.1.2',
            'account_name' => 'Belanja Operasi 2',
            'kategori_belanja' => 'Operasi',
            'period_year' => 2026,
            'total_budget' => 30000000,
            'remaining_budget' => 20000000,
        ]);

        Budget::create([
            'account_code' => '1.2.1',
            'account_name' => 'Belanja Modal',
            'kategori_belanja' => 'Modal',
            'period_year' => 2026,
            'total_budget' => 50000000,
            'remaining_budget' => 50000000,
        ]);

        $this->actingAs($keuangan)
            ->get(route('reports.index', ['year' => 2026, 'kategori' => 'Operasi']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('budgets', 2)
                ->where('budgets.0.account_code', '1.1.2')
                ->where('budgets.1.account_code', '1.1.10')
                ->where('availableYears', fn ($years) => in_array(2026, $years->toArray(), true))
            );
    }
}
