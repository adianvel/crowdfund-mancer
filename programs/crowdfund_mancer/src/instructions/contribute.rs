use anchor_lang::prelude::*;
use crate::state::*;
use crate::errors::*;

#[derive(Accounts)]
pub struct Contribute<'info> {
    #[account(mut)]
    pub campaign: Account<'info, Campaign>,
    #[account(
        mut,
        seeds = [b"vault", campaign.key().as_ref()],
        bump
    )]
    pub vault: SystemAccount<'info>,
    #[account(
        init_if_needed,
        payer = donor,
        space = 8 + 32 + 8,
        seeds = [b"contribution", campaign.key().as_ref(), donor.key().as_ref()],
        bump
    )]
    pub contribution: Account<'info, Contribution>,
    #[account(mut)]
    pub donor: Signer<'info>,
    pub system_program: Program<'info, System>,
}

pub fn handler(ctx: Context<Contribute>, amount: u64) -> Result<()> {
    let campaign = &mut ctx.accounts.campaign;
    let contribution = &mut ctx.accounts.contribution;

    let clock = Clock::get()?;
    require!(clock.unix_timestamp < campaign.deadline, CrowdfundError::CampaignEnded);

    // System transfer from donor to vault
    let cpi_context = CpiContext::new(
        ctx.accounts.system_program.to_account_info(),
        anchor_lang::system_program::Transfer {
            from: ctx.accounts.donor.to_account_info(),
            to: ctx.accounts.vault.to_account_info(),
        },
    );
    anchor_lang::system_program::transfer(cpi_context, amount)?;

    campaign.raised = campaign.raised.checked_add(amount).ok_or(CrowdfundError::MathOverflow)?;
    
    contribution.amount = contribution.amount.checked_add(amount).ok_or(CrowdfundError::MathOverflow)?;
    contribution.donor = ctx.accounts.donor.key();
    
    msg!("Contributed: {} lamports, total={}", amount, campaign.raised);
    Ok(())
}
