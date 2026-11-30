<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DemoLoginTest extends TestCase
{
    use RefreshDatabase;

    private function seedDemoAccounts(): void
    {
        User::factory()->student()->create(['email' => 'mattias@kernellearn.com']);
        User::factory()->instructor()->create(['email' => 'andrea@kernellearn.com']);
        User::factory()->admin()->create(['email' => 'admin@kernellearn.com']);
    }

    public function test_config_reports_demo_off_by_default(): void
    {
        $this->getJson('/api/v1/auth/config')
            ->assertOk()
            ->assertExactJson(['success' => true, 'data' => ['demo' => false]]);
    }

    public function test_config_reports_demo_on_when_enabled(): void
    {
        config(['app.demo' => true]);

        $this->getJson('/api/v1/auth/config')
            ->assertOk()
            ->assertJsonPath('data.demo', true);
    }

    public function test_demo_login_does_not_exist_outside_demo_mode(): void
    {
        $this->seedDemoAccounts();

        $this->postJson('/api/v1/auth/demo', ['role' => 'admin'])->assertNotFound();
    }

    public function test_demo_login_signs_in_the_seeded_account_of_each_role(): void
    {
        config(['app.demo' => true]);
        $this->seedDemoAccounts();

        foreach (['student' => 'mattias', 'instructor' => 'andrea', 'admin' => 'admin'] as $role => $name) {
            $response = $this->postJson('/api/v1/auth/demo', ['role' => $role])
                ->assertOk()
                ->assertJsonPath('success', true)
                ->assertJsonPath('data.user.role', $role)
                ->assertJsonPath('data.user.email', "{$name}@kernellearn.com");

            $this->app['auth']->forgetGuards();
            $this->withToken($response->json('data.token'))
                ->getJson('/api/v1/auth/me')
                ->assertOk();
        }
    }

    public function test_demo_login_rejects_unknown_roles(): void
    {
        config(['app.demo' => true]);
        $this->seedDemoAccounts();

        $this->postJson('/api/v1/auth/demo', ['role' => 'root'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['role']);
    }

    public function test_demo_blocks_profile_changes_and_user_management(): void
    {
        config(['app.demo' => true]);
        $this->seedDemoAccounts();
        $admin = User::where('email', 'admin@kernellearn.com')->first();
        $student = User::where('email', 'mattias@kernellearn.com')->first();
        $token = $admin->createToken('test')->plainTextToken;

        $this->withToken($token)->putJson('/api/v1/profile', ['name' => 'Otro'])
            ->assertForbidden()
            ->assertJson(['success' => false]);
        $this->withToken($token)->patchJson("/api/v1/admin/users/{$student->id}/toggle-status")
            ->assertForbidden();
        $this->withToken($token)->deleteJson("/api/v1/admin/users/{$student->id}")
            ->assertForbidden();
        $this->postJson('/api/v1/auth/reset-password', [])->assertForbidden();

        $this->assertTrue($student->fresh()->isActive());
    }

    public function test_profile_changes_still_work_outside_demo_mode(): void
    {
        $user = User::factory()->create();

        $this->withToken($user->createToken('test')->plainTextToken)
            ->putJson('/api/v1/profile', ['name' => 'Nuevo Nombre'])
            ->assertOk();

        $this->assertSame('Nuevo Nombre', $user->fresh()->name);
    }
}
