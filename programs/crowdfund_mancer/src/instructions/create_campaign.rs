use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct CreateCampaign<'info> {
    #[account(
        init,
        payer = creator,
        space = 8 + 32 + 8 + 8 + 8 + 1,
        seeds = [b"campaign", creator.key().as_ref()],
        bump
    )]
    pub campaign: Account<'info, Campaign>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<CreateCampaign>, goal: u64, deadline: i64) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;
    campaign.creator = ctx.accounts.creator.key();
    campaign.goal = goal;
    campaign.deadline = deadline;
    campaign.raised = 0;
    campaign.claimed = false;

    let clock = Clock::get()?;
    require!(deadline > clock.unix_timestamp, CrowdfundError::InvalidDeadline);

    msg!("Campaign created: goal={}, deadline={}", goal, deadline);
    Ok(())
}
