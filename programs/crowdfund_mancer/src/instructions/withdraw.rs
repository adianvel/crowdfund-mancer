use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut, has_one = creator)]
    pub campaign: Account<'info, Campaign>,
    #[account(
        mut,
        seeds = [b"vault", campaign.key().as_ref()],
        bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<Withdraw>) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;

    let clock = Clock::get()?;
    require!(campaign.raised >= campaign.goal, CrowdfundError::GoalNotReached);
    require!(clock.unix_timestamp >= campaign.deadline, CrowdfundError::CampaignNotEnded);
    require!(!campaign.claimed, CrowdfundError::AlreadyClaimed);

    let vault_balance = ctx.accounts.vault.lamports();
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
            &ctx.accounts.creator.key(),
            vault_balance,
        ),
        &[
            ctx.accounts.vault.to_account_info(),
            ctx.accounts.creator.to_account_info(),
            ctx.accounts.system_program.to_account_info(),
        ],
        signer_seeds,
    )?;

    campaign.claimed = true;
    msg!("Withdrawn: {} lamports", vault_balance);
    Ok(())
}
