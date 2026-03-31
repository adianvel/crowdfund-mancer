use anchor_lang::prelude::*;

#[error_code]
pub enum CrowdfundError {
    #[msg("Deadline must be in the future")]
    InvalidDeadline,
    #[msg("Campaign has ended")]
    CampaignEnded,
    #[msg("Campaign has not reached its goal")]
    GoalNotReached,
    #[msg("Campaign reached its goal")]
    GoalReached,
    #[msg("Campaign is still active")]
    CampaignNotEnded,
    #[msg("Campaign funds have already been claimed")]
    AlreadyClaimed,
    #[msg("Math operation overflowed")]
    MathOverflow,
}
