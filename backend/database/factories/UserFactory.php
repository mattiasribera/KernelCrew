<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Rol;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class UserFactory extends Factory
{
    protected static ?string $password;

    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'role_id' => fn () => self::roleId('student'),
            'is_active' => true,
            'remember_token' => Str::random(10),
        ];
    }

    public function admin(): static
    {
        return $this->state(fn (array $attributes) => [
            'role_id' => self::roleId('admin'),
        ]);
    }

    public function instructor(): static
    {
        return $this->state(fn (array $attributes) => [
            'role_id' => self::roleId('instructor'),
        ]);
    }

    public function student(): static
    {
        return $this->state(fn (array $attributes) => [
            'role_id' => self::roleId('student'),
        ]);
    }

    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Role id by name, created the same way RoleAndPermissionSeeder does (the `role` column was
     * replaced by `role_id` in 2026_04_23_000005).
     */
    private static function roleId(string $name): int
    {
        $descriptions = ['admin' => 'Administrador', 'instructor' => 'Instructor', 'student' => 'Estudiante'];

        return Rol::updateOrCreate(['nombre' => $name], ['descripcion' => $descriptions[$name]])->id;
    }
}
