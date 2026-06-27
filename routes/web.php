<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DeliveryOptionController;
use App\Http\Controllers\Editor\EditorAiPlanController;
use App\Http\Controllers\Editor\EditorImageLibraryController;
use App\Http\Controllers\Editor\EditorPublishController;
use App\Http\Controllers\Editor\EditorTemplateLibraryController;
use App\Http\Controllers\Editor\EditorTemplatePublishController;
use App\Http\Controllers\Editor\EditorWorkspaceController;
use App\Http\Controllers\Editor\PublicEditorTemplateLibraryController;
use App\Http\Controllers\Editor\PublicQuoteExportController;
use App\Http\Controllers\ExportSettingController;
use App\Http\Controllers\ImageController;
use App\Http\Controllers\PresentationController;
use App\Http\Controllers\QuotationController;
use App\Http\Controllers\SlideController;
use App\Http\Controllers\TemplateAiProviderModelController;
use App\Http\Controllers\TemplateAiSettingController;
use App\Http\Controllers\TemplateController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return to_route('login');
})->name('home');

Route::get('presentation-viewer/{user:presentation_slug}', [PresentationController::class, 'publicViewer'])->name('presentation.public.viewer');
Route::get('presentation-viewer/{user:presentation_slug}/state', [PresentationController::class, 'publicState'])->name('presentation.public.state');
Route::get('quote-editor', [EditorWorkspaceController::class, 'publicIndex'])->name('quote-editor.index');
Route::get('quote-editor/library/templates', PublicEditorTemplateLibraryController::class)->name('quote-editor.library.templates');
Route::post('quote-editor/pdf', PublicQuoteExportController::class)->name('quote-editor.export.pdf');
Route::post('editor/ai/plan', EditorAiPlanController::class)->name('editor.ai.plan');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('editor', [EditorWorkspaceController::class, 'index'])->name('editor.index');
    Route::get('editor/templates/create', [EditorWorkspaceController::class, 'createTemplate'])->name('editor.templates.create');
    Route::get('editor/templates/{template}/edit', [EditorWorkspaceController::class, 'editTemplate'])->name('editor.templates.edit');
    Route::get('editor/workspace', [EditorWorkspaceController::class, 'workspace'])->name('editor.workspace');
    Route::get('presentation/controller', [PresentationController::class, 'controller'])->name('presentation.controller');
    Route::get('presentation/viewer', [PresentationController::class, 'viewer'])->name('presentation.viewer');
    Route::get('presentation/state', [PresentationController::class, 'state'])->name('presentation.state');
    Route::patch('presentation/state', [PresentationController::class, 'update'])->name('presentation.update');
    Route::resource('users', UserController::class)->except('show');
    Route::patch('templates/reorder', [TemplateController::class, 'reorderBulk'])->name('templates.reorder.bulk');
    Route::resource('templates', TemplateController::class)->except('show');
    Route::patch('templates/{template}/reorder', [TemplateController::class, 'reorder'])->name('templates.reorder');
    Route::get('quotations/{quotation}/preview', [QuotationController::class, 'preview'])->name('quotations.preview');
    Route::get('quotations/{quotation}/download-pdf', [QuotationController::class, 'downloadPdf'])->name('quotations.download-pdf');
    Route::resource('quotations', QuotationController::class)->except('destroy');
    Route::delete('quotations/{quotation}', [QuotationController::class, 'destroy'])->name('quotations.destroy');
    Route::resource('delivery-options', DeliveryOptionController::class)->except('show');
    Route::get('export-settings', [ExportSettingController::class, 'edit'])->name('export-settings.edit');
    Route::put('export-settings', [ExportSettingController::class, 'update'])->name('export-settings.update');
    Route::put('export-settings/ai', [TemplateAiSettingController::class, 'update'])->name('export-settings.ai.update');
    Route::put('settings/ai', [TemplateAiSettingController::class, 'update'])->name('settings.ai.update');
    Route::get('export-settings/ai/providers/{provider}/models', [TemplateAiProviderModelController::class, 'show'])->name('export-settings.ai.providers.models.show');
    Route::post('export-settings/ai/providers/{provider}/models/refresh', [TemplateAiProviderModelController::class, 'refresh'])->name('export-settings.ai.providers.models.refresh');
    Route::patch('images/reorder', [ImageController::class, 'reorderBulk'])->name('images.reorder.bulk');
    Route::resource('images', ImageController::class)->except('show');
    Route::patch('images/{image}/reorder', [ImageController::class, 'reorder'])->name('images.reorder');
    Route::get('editor/library/templates', EditorTemplateLibraryController::class)->name('editor.library.templates');
    Route::get('editor/library/images', EditorImageLibraryController::class)->name('editor.library.images');
    Route::post('editor/publish', [EditorPublishController::class, 'store'])->name('editor.publish.store');
    Route::put('editor/publish/{slide}', [EditorPublishController::class, 'update'])->name('editor.publish.update');
    Route::post('editor/templates', [EditorTemplatePublishController::class, 'store'])->name('editor.templates.store');
    Route::put('editor/templates/{template}', [EditorTemplatePublishController::class, 'update'])->name('editor.templates.update');
    Route::patch('slides/reorder', [SlideController::class, 'reorder'])->name('slides.reorder');
    Route::resource('slides', SlideController::class)->except('show');
});
Route::get('/debug-upload-limits', function () {
    return [
        'php_ini_loaded_file' => php_ini_loaded_file(),
        'upload_max_filesize' => ini_get('upload_max_filesize'),
        'post_max_size' => ini_get('post_max_size'),
        'memory_limit' => ini_get('memory_limit'),
        'max_execution_time' => ini_get('max_execution_time'),
        'max_input_time' => ini_get('max_input_time'),
        'file_uploads' => ini_get('file_uploads'),
        'upload_tmp_dir' => ini_get('upload_tmp_dir'),
    ];
});
require __DIR__.'/settings.php';
