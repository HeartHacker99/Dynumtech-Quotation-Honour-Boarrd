<?php

namespace App\Http\Controllers;

use App\Actions\Dashboard\BuildDashboardData;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request, BuildDashboardData $buildDashboardData): Response
    {
        return Inertia::render('Dashboard', $buildDashboardData->handle($request->user()));
    }
}
