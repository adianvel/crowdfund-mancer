# Crowdfund Mancer 🧙‍♂️

A decentralized crowdfunding smart contract built on the Solana blockchain using the **Anchor** framework. 

This program allows creators to launch funding campaigns with specific goals and deadlines. Donors can seamlessly deposit SOL tokens securely into a Program Derived Address (PDA) vault. If the campaign meets its goal before the deadline, the creator can withdraw the funds. If the campaign fails to meet its goal by the deadline, donors are guaranteed a full refund of their contributions.

## Features ✨
- **Create Campaign:** Initialize a crowdfunding campaign with a target goal (in lamports) and an on-chain deadline.
- **Contribute:** Send SOL to the campaign's vault. Funds are locked in a PDA, ensuring they cannot be accessed maliciously.
- **Withdraw:** If the campaign's raised amount `>=$` the target goal *and* the deadline has elapsed, the creator can claim the funds.
- **Refund:** If the campaign's raised amount `<$` the target goal *and* the deadline has elapsed, any donor can retrieve their exact contribution back from the vault.

## Project Structure 🗂️
This program strictly follows Anchor's modular architecture best practices for readability and security:

```text
├── programs/crowdfund_mancer/src/
│   ├── lib.rs                    # Program entrypoint and instruction router
│   ├── errors.rs                 # Custom ErrorCode dictionary
│   ├── state/
│   │   ├── mod.rs
│   │   └── campaign.rs           # Campaign and Contribution data structures
│   ├── instructions/
│   │   ├── mod.rs
│   │   ├── create_campaign.rs    # Logic & Accounts for creating campaigns
│   │   ├── contribute.rs         # Logic & Accounts for donating SOL
│   │   ├── withdraw.rs           # Logic & Accounts for withdrawing successful funds
│   │   └── refund.rs             # Logic & Accounts for refunding donors on failure
├── tests/
│   └── crowdfund_mancer.ts       # Comprehensive E2E test suite
└── Anchor.toml                   # Workspace configuration
```

## Deployed Program (Devnet) 🌐
The program is natively deployed to the Solana Devnet.
- **Program ID:** `FmyxdcDRHmQ7UjtGMWKh3RaJ7ymcB59hZCpFaWYTFziD`

---

## Getting Started 🚀

### 1. Prerequisites
Ensure you have the following installed on your machine (or inside WSL):
- [Rust](https://www.rust-lang.org/tools/install)
- [Solana CLI](https://docs.solana.com/cli/install-solana-cli-tools)
- [Anchor CLI](https://www.anchor-lang.com/docs/installation)
- [Node.js & Yarn/NPM](https://nodejs.org/)

### 2. Clone and Install Dependencies
```bash
# Navigate to the project root
cd crowdfund-mancer

# Install Javascript test dependencies
npm install
# or
yarn install
```

### 3. Build the Program
To compile the smart contract and generate the Anchor IDL (JSON), run:
```bash
anchor build
```

### 4. Running the Tests
The test suite spans across all the contract's functionalities utilizing the TypeScript Mocha framework.

**Note:** If you are running against a local test validator, ensure your `Anchor.toml` is set to `cluster = "localnet"` and simply run:
```bash
anchor test
```

If you are running tests against `devnet`, ensure you have Devnet SOL in your CLI wallet, `cluster = "devnet"`, and execute:
```bash
export ANCHOR_PROVIDER_URL="https://api.devnet.solana.com"
export ANCHOR_WALLET="~/.config/solana/id.json" # Change path according to your OS
npx ts-mocha -p tsconfig.json tests/**/*.ts
```

## Security Assumptions 🛡️
- Every transaction enforces strict signer and timescale verifications. 
- Funds are stored rigidly in Vaults constructed using deterministic PDAs mapping securely bounded back to their respective Campaign instances `[b"vault", campaign_pubkey]`.
