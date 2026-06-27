<?php

namespace App\Services\AI\Editor;

class TemplateAiActionSchema
{
    public const CLARIFICATION_MODES = [
        'needs_clarification',
        'answer_question',
    ];

    public const RESERVED_TEXT_TARGETS = [
        'header',
        'title',
        'title-main',
        'subheader',
        'subtitle',
        'title-sub',
        'title-organization',
        'organization',
        'footer',
        'content',
        'board-background',
        'board-border',
        'selected-object',
        'selected',
        'current',
        'winner-names',
        'winner-years',
        'winner-rows',
        'winner-entries',
        'winner-name',
        'winner-year',
    ];

    public const ALLOWED_ACTIONS = [
        'create_honour_board',
        'modify_honour_board',
        'create_template_from_scratch',
        'set_board_type',
        'set_style',
        'set_finish',
        'set_size',
        'set_board_profile',
        'add_text',
        'update_text',
        'update_board_text',
        'remove_object',
        'remove_board_entries',
        'cleanup_sample_text',
        'remove_placeholder_text',
        'move_object',
        'add_dividing_line',
        'append_board_entries',
        'replace_board_entries',
        'update_board_entry',
        'toggle_extra',
        'set_delivery_option',
        'set_fill',
        'set_stroke',
        'set_stroke_width',
        'set_opacity',
        'set_radius',
        'set_layer_order',
        'add_shape',
        'add_logo_placeholder',
        'arrange_logo',
        'change_board_theme',
        'change_board_finish',
        'change_board_profile',
        'change_layout_columns',
        'replace_board_background_with_shape_system',
    ];

    /**
     * @return array<int, string>
     */
    public static function allowedActions(): array
    {
        return self::ALLOWED_ACTIONS;
    }

    /**
     * @return array<int, string>
     */
    public static function reservedTextTargets(): array
    {
        return self::RESERVED_TEXT_TARGETS;
    }

    /**
     * @return array<int, string>
     */
    public static function clarificationModes(): array
    {
        return self::CLARIFICATION_MODES;
    }
}
