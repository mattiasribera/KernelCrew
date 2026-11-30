<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CourseRoutesTest extends TestCase
{
    use RefreshDatabase;

    public function test_accessible_courses_reaches_the_access_controller_not_course_detail(): void
    {
        $token = User::factory()->create()->createToken('test')->plainTextToken;

        $response = $this->withToken($token)->getJson('/api/v1/courses/accessible');

        // Without a subscription the access controller answers 403 with its own message;
        // before the fix this path fell into CourseController@show(int $id) and returned 500.
        $response->assertForbidden()->assertJson(['message' => 'No tienes suscripción activa']);
    }

    public function test_accessible_courses_requires_authentication(): void
    {
        $this->getJson('/api/v1/courses/accessible')->assertUnauthorized();
    }

    public function test_course_detail_still_resolves_numeric_ids(): void
    {
        $this->getJson('/api/v1/courses/999999')->assertNotFound();
    }
}
