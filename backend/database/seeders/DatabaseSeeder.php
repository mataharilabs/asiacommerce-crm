<?php

namespace Database\Seeders;

use App\Models\Label;
use App\Models\Team;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // Teams: Sales + CS (BRIEF seed).
        $sales = Team::firstOrCreate(
            ['name' => 'Sales'],
            ['assignment_rule' => Team::RULE_ROUND_ROBIN],
        );
        Team::firstOrCreate(
            ['name' => 'CS'],
            ['assignment_rule' => Team::RULE_ROUND_ROBIN],
        );

        // One admin.
        User::firstOrCreate(
            ['email' => 'admin@asiacommerce.net'],
            [
                'name' => 'Admin AsiaCommerce',
                'password' => Hash::make('password'),
                'role' => User::ROLE_ADMIN,
                'team_id' => $sales->id,
            ],
        );

        // Seven labels (BRIEF).
        $labels = [
            ['name' => 'Prospek', 'color' => '#3b82f6'],
            ['name' => 'Negosiasi', 'color' => '#f59e0b'],
            ['name' => 'Closing', 'color' => '#10b981'],
            ['name' => 'Pelanggan lama', 'color' => '#6366f1'],
            ['name' => 'Komplain', 'color' => '#ef4444'],
            ['name' => 'VIP', 'color' => '#a855f7'],
            ['name' => 'Reseller', 'color' => '#14b8a6'],
        ];

        foreach ($labels as $label) {
            Label::firstOrCreate(['name' => $label['name']], ['color' => $label['color']]);
        }
    }
}
