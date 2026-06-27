<?php

namespace App\Http\Controllers;

use App\Actions\TemplateAi\UpsertTemplateAiSettings;
use App\Http\Requests\UpdateTemplateAiSettingsRequest;
use Illuminate\Http\RedirectResponse;

class TemplateAiSettingController extends Controller
{
    public function update(
        UpdateTemplateAiSettingsRequest $request,
        UpsertTemplateAiSettings $upsertTemplateAiSettings,
    ): RedirectResponse {
        $upsertTemplateAiSettings->handle($request->validated());

        return to_route('export-settings.edit');
    }
}
