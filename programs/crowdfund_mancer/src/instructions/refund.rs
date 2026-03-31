use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct Refund<'info> {
    #[account(mut)]
    pub campaign: Account<'info, Campaign>,
    #[account(
        mut,
        seeds = [b"vault", campaign.key().as_ref()],
        bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(
        mut,
        seeds = [b"contribution", campaign.key().as_ref(), donor.key().as_ref()],
        bump,
        close = donor
    )]
    pub contribution: Account<'info, Contribution>,
    #[account(mut)]
    pub donor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<Refund>) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;
    let clock = Clock::get()?;

    require!(campaign.raised < campaign.goal, CrowdfundError::GoalReached);
    require!(clock.unix_timestamp >= campaign.deadline, CrowdfundError::CampaignNotEnded);

    let refund_amount = ctx.accounts.contribution.amount;
    let bump = ctx.bumps.vault;
    let campaign_key = campaign.key();
    
    let seeds = &[
        b"vault".as_ref(),
        campaign_key.as_ref(),
        &[bump],
    ];
    let signer_seeds = &[&seeds[..]];

    anchor_lang::solana_program::program::invoke_signed(
        &anchor_lang::solana_program::system_instruction::transfer(
            &ctx.accounts.vault.key(),
            &ctx.accounts.donor.key(),
            refund_amount,
        ),
        &[
            ctx.accounts.vault.to_account_info(),
            ctx.accounts.donor.to_account_info(),
            ctx.accounts.system_program.to_account_info(),
        ],
        signer_seeds,
    )?;

    msg!("Refunded: {} lamports", refund_amount);
    Ok(())
}
