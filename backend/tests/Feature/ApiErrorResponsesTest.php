<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class ApiErrorResponsesTest extends TestCase
{
    use RefreshDatabase;

    public function test_thrown_validation_errors_return_422_with_field_errors(): void
    {
        Route::post('/api/v1/_test/validate', fn (Request $request) => $request->validate(['email' => 'required']));

        $this->postJson('/api/v1/_test/validate', [])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email']);
    }

    public function test_hand_written_validation_still_returns_422(): void
    {
        $this->postJson('/api/v1/auth/register', [])->assertUnprocessable();
    }

    public function test_unexpected_errors_return_500_without_leaking_the_exception_message(): void
    {
        config(['app.debug' => false]);
        Route::get('/api/v1/_test/boom', fn () => throw new \RuntimeException('SQLSTATE secret detail'));

        $this->getJson('/api/v1/_test/boom')
            ->assertStatus(500)
            ->assertJson(['success' => false, 'message' => 'Error interno del servidor'])
            ->assertDontSee('SQLSTATE secret detail');
    }

    public function test_http_errors_keep_their_status(): void
    {
        $this->getJson('/api/v1/courses/999999')->assertNotFound();
    }
}
