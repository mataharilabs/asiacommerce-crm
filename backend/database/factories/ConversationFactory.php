<?php

namespace Database\Factories;

use App\Models\Contact;
use App\Models\Conversation;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Conversation>
 */
class ConversationFactory extends Factory
{
    protected $model = Conversation::class;

    public function definition(): array
    {
        return [
            'contact_id' => Contact::factory(),
            'team_id' => Team::factory(),
            'channel_id' => null,
            'status' => Conversation::STATUS_NEW,
            'handled_by' => Conversation::HANDLED_BY_HUMAN,
            'assignee_id' => null,
            'unread_count' => 0,
        ];
    }

    public function forTeam(Team $team): static
    {
        return $this->state(fn () => ['team_id' => $team->id]);
    }
}
