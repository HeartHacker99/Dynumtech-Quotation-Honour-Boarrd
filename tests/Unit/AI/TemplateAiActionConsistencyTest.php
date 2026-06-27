<?php

namespace Tests\Unit\AI;

use App\Services\AI\Editor\AiCapabilityRegistry;
use App\Services\AI\Editor\TemplateAiActionSchema;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class TemplateAiActionConsistencyTest extends TestCase
{
    public function test_registry_and_schema_share_the_same_executable_action_types(): void
    {
        $registry = new AiCapabilityRegistry();
        $allowedActions = TemplateAiActionSchema::allowedActions();

        $this->assertSame($allowedActions, $registry->actionTypes());

        $script = File::get(public_path('assets/editor/script.js'));

        foreach ($allowedActions as $actionType) {
            $this->assertStringContainsString($actionType, $script, "Frontend executor is missing action type {$actionType}.");
        }
    }

    public function test_registry_allows_only_explicitly_documented_internal_aliases_besides_executable_actions(): void
    {
        $registry = new AiCapabilityRegistry();
        $allowedActions = TemplateAiActionSchema::allowedActions();
        $internalAliases = [
            'create_canvas',
            'replace_canvas',
            'resize_canvas',
            'load_template',
            'replace_current_design',
        ];

        $registryNames = array_values(array_map(
            static fn (array $entry): string => (string) ($entry['name'] ?? ''),
            $registry->all(),
        ));

        $extraNames = array_values(array_diff($registryNames, $allowedActions));

        foreach ($extraNames as $name) {
            $this->assertContains($name, $internalAliases, "Registry action {$name} should be exposed as an explicit internal alias or mapped to a schema action.");
        }
    }
}
