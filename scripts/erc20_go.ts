import { network } from "hardhat";

// ===================== 1. 环境变量与常量配置（集中管理） =====================
// 必填环境变量校验
const REQUIRED_ENV = [
  "CONTRACT_ADDRESS_AUCTION_PROXY",
  "CONTRACT_ADDRESS_ERC20",
];

// 校验必填环境变量
REQUIRED_ENV.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`❌ 环境变量 ${key} 未配置，请在.env文件中补充`);
  }
});

// 核心配置（从环境变量/硬编码读取）
const CONFIG = {
  erc20Address: process.env.CONTRACT_ADDRESS_ERC20!,
  spenderAddress: process.env.CONTRACT_ADDRESS_AUCTION_PROXY!,
  mintAmount: process.env.MINT_AMOUNT || "10000", // 铸造数量（枚）
  approveAmount: process.env.APPROVE_AMOUNT || process.env.MINT_AMOUNT || "1", // 授权数量（枚）
  targetAddresses: [] as string[], // 动态初始化目标地址
};

// ===================== 2. 工具函数（通用能力封装） =====================
/**
 * 初始化连接与签名者
 */
async function initContext() {
  const connection = await network.getOrCreate();
  const { ethers } = connection;
  const signers = await ethers.getSigners();

  // 初始化目标地址（优先用环境变量，否则用本地签名者）
  CONFIG.targetAddresses = process.env.TARGET_ADDRESSES
    ? process.env.TARGET_ADDRESSES.split(",").map((addr) => addr.trim())
    : signers.slice(0, 4).map((s) => s.address);

  return { ethers, signers, connection };
}

/**
 * 获取 ERC20 合约实例（支持指定签名者）
 */
async function getERC20Contract(signer?: any) {
  const { ethers } = await initContext();
  const contract = await ethers.getContractAt("MyERC20", CONFIG.erc20Address);
  return signer ? contract.connect(signer) : contract;
}

/**
 * 获取地址对应的签名者
 */
async function getSignerByAddress(address: string) {
  const { signers } = await initContext();
  const targetSigner = signers.find(
    (s) => s.address.toLowerCase() === address.toLowerCase(),
  );
  if (!targetSigner) {
    throw new Error(`❌ 找不到地址 ${address} 对应的签名者`);
  }
  return targetSigner;
}

/**
 * 格式化金额（最小单位 ↔ 可读单位）
 */
async function formatAmount(amount: bigint | string, toWei = true) {
  const erc20 = await getERC20Contract();
  const decimals = await erc20.decimals();
  const { ethers } = await initContext();

  if (toWei) {
    return ethers.parseUnits(amount.toString(), decimals);
  } else {
    return ethers.formatUnits(BigInt(amount), decimals);
  }
}

// ===================== 3. EIP-20 标准方法封装（核心扩展） =====================
/**
 * EIP-20 标准：查询代币名称
 */
async function getERC20Name() {
  const erc20 = await getERC20Contract();
  return await erc20.name();
}

/**
 * EIP-20 标准：查询代币符号
 */
async function getERC20Symbol() {
  const erc20 = await getERC20Contract();
  return await erc20.symbol();
}

/**
 * EIP-20 标准：查询小数位数
 */
async function getERC20Decimals() {
  const erc20 = await getERC20Contract();
  return await erc20.decimals();
}

/**
 * EIP-20 标准：查询总供应量
 */
async function getERC20TotalSupply() {
  const erc20 = await getERC20Contract();
  const totalSupply = await erc20.totalSupply();
  const formatted = await formatAmount(totalSupply, false);
  return { raw: totalSupply, formatted };
}

/**
 * EIP-20 标准：查询地址余额
 */
async function getERC20Balance(address: string) {
  const erc20 = await getERC20Contract();
  const balance = await erc20.balanceOf(address);
  const formatted = await formatAmount(balance, false);
  return { raw: balance, formatted };
}

/**
 * EIP-20 标准：转账
 * @param from 转出地址
 * @param to 转入地址
 * @param amount 转账金额（枚）
 */
async function erc20Transfer(from: string, to: string, amount: string) {
  const signer = await getSignerByAddress(from);
  const erc20 = await getERC20Contract(signer);
  const amountWei = await formatAmount(amount);

  console.log(`📤 正在从 ${from} 转账 ${amount} 枚代币到 ${to}...`);
  const tx = await erc20.transfer(to, amountWei);
  const receipt = await tx.wait(1);

  console.log(`✅ 转账成功！交易哈希: ${tx.hash}`);
  console.log(`📌 区块高度: ${receipt!.blockNumber}`);
  return tx;
}

/**
 * EIP-20 标准：授权第三方转账
 * @param owner 授权者地址
 * @param spender 被授权者地址
 * @param amount 授权金额（枚）
 */
async function erc20Approve(owner: string, spender: string, amount: string) {
  const signer = await getSignerByAddress(owner);
  const erc20 = await getERC20Contract(signer);
  const amountWei = await formatAmount(amount);

  console.log(`🔑 正在给 ${owner} 授权 ${amount} 枚代币给 ${spender}...`);
  const tx = await erc20.approve(spender, amountWei);
  const receipt = await tx.wait(1);

  console.log(`✅ 授权成功！交易哈希: ${tx.hash}`);
  console.log(`📌 区块高度: ${receipt!.blockNumber}`);
  return tx;
}

/**
 * EIP-20 标准：查询授权额度
 * @param owner 授权者地址
 * @param spender 被授权者地址
 */
async function getERC20Allowance(owner: string, spender: string) {
  const erc20 = await getERC20Contract();
  const allowance = await erc20.allowance(owner, spender);
  const formatted = await formatAmount(allowance, false);
  return { raw: allowance, formatted };
}

/**
 * EIP-20 标准：第三方转账（transferFrom）
 * @param spender 被授权者地址
 * @param from 转出地址
 * @param to 转入地址
 * @param amount 转账金额（枚）
 */
async function erc20TransferFrom(
  spender: string,
  from: string,
  to: string,
  amount: string,
) {
  const signer = await getSignerByAddress(spender);
  const erc20 = await getERC20Contract(signer);
  const amountWei = await formatAmount(amount);

  console.log(
    `🔄 正在以 ${spender} 身份从 ${from} 转账 ${amount} 枚代币到 ${to}...`,
  );
  const tx = await erc20.transferFrom(from, to, amountWei);
  const receipt = await tx.wait(1);

  console.log(`✅ 第三方转账成功！交易哈希: ${tx.hash}`);
  console.log(`📌 区块高度: ${receipt!.blockNumber}`);
  return tx;
}

// ===================== 4. 业务逻辑函数（原有功能升级） =====================
/**
 * 批量铸造代币（铸造后自动授权）
 */
async function batchMintAndApprove() {
  console.log("=== 开始批量铸造 ERC20 代币并授权 ===\n");
  console.log(`目标合约: ${CONFIG.erc20Address}`);
  console.log(`铸造数量: ${CONFIG.mintAmount} 枚/地址`);
  console.log(`授权数量: ${CONFIG.approveAmount} 枚/地址`);
  console.log(`目标地址: ${CONFIG.targetAddresses.join(", ")}\n`);

  const erc20 = await getERC20Contract();
  const mintAmountWei = await formatAmount(CONFIG.mintAmount);

  for (const [index, address] of CONFIG.targetAddresses.entries()) {
    try {
      // 1. 铸造代币（仅管理员可执行）
      console.log(`\n🏭 处理地址 ${index} (${address})：`);
      const mintTx = await erc20.mint(address, mintAmountWei);
      await mintTx.wait(1);
      console.log(`  ✅ 铸造完成，交易哈希: ${mintTx.hash}`);

      // 2. 自动授权
      await erc20Approve(address, CONFIG.spenderAddress, CONFIG.approveAmount);
    } catch (error) {
      console.error(
        `\n❌ 地址 ${index} (${address}) 处理失败:`,
        (error as Error).message,
      );
      continue;
    }
  }

  console.log("\n=== 批量铸造+授权完成 ===");
}

/**
 * 批量授权代币额度
 */
async function batchApprove() {
  console.log("=== 开始批量授权 ERC20 代币额度 ===\n");
  console.log(`目标合约: ${CONFIG.erc20Address}`);
  console.log(`被授权者: ${CONFIG.spenderAddress}`);
  console.log(`授权数量: ${CONFIG.approveAmount} 枚/地址`);
  console.log(`目标地址: ${CONFIG.targetAddresses.join(", ")}\n`);

  for (const [index, address] of CONFIG.targetAddresses.entries()) {
    try {
      console.log(`\n🔑 处理地址 ${index} (${address})：`);
      await erc20Approve(address, CONFIG.spenderAddress, CONFIG.approveAmount);
    } catch (error) {
      console.error(
        `\n❌ 地址 ${index} (${address}) 授权失败:`,
        (error as Error).message,
      );
      continue;
    }
  }

  console.log("\n=== 批量授权完成 ===");
}

/**
 * 批量查询余额与授权额度
 */
async function batchQueryBalancesAndAllowances() {
  console.log("=== 开始查询 ERC20 余额与授权额度 ===\n");
  console.log(`目标合约: ${CONFIG.erc20Address}`);
  console.log(`被授权者: ${CONFIG.spenderAddress}\n`);

  // 查询代币基础信息
  const [name, symbol, decimals, totalSupply] = await Promise.all([
    getERC20Name(),
    getERC20Symbol(),
    getERC20Decimals(),
    getERC20TotalSupply(),
  ]);

  console.log(`📄 代币信息：`);
  console.log(`  名称: ${name}`);
  console.log(`  符号: ${symbol}`);
  console.log(`  小数位: ${decimals}`);
  console.log(`  总供应量: ${totalSupply.formatted} ${symbol}\n`);

  // 查询每个地址的余额和授权
  let totalBalance = 0n;
  for (const [index, address] of CONFIG.targetAddresses.entries()) {
    try {
      const [balance, allowance] = await Promise.all([
        getERC20Balance(address),
        getERC20Allowance(address, CONFIG.spenderAddress),
      ]);
      totalBalance += balance.raw;

      console.log(`🏦 地址 ${index} (${address})：`);
      console.log(`  余额: ${balance.formatted} ${symbol}`);
      console.log(
        `  授权给 ${CONFIG.spenderAddress} 的额度: ${allowance.formatted} ${symbol}`,
      );
    } catch (error) {
      console.error(
        `\n❌ 地址 ${index} (${address}) 查询失败:`,
        (error as Error).message,
      );
      continue;
    }
  }

  // 总余额统计
  const totalBalanceFormatted = await formatAmount(totalBalance, false);
  console.log(`\n📊 所有地址总余额: ${totalBalanceFormatted} ${symbol}`);
  console.log("=== 查询完成 ===");
}

// ===================== 5. 主函数（命令行入口） =====================
async function main() {
  // 初始化上下文
  await initContext();

  // 获取命令行参数
  const command = process.env.ERC20_COMMAND?.toLowerCase() || "";
  const supportedCommands = [
    "mint", // 批量铸造+授权
    "approve", // 批量授权
    "query", // 批量查询余额/授权
    "transfer", // 单次转账
    "transfer-from", // 单次第三方转账
    "total-supply", // 查询总供应量
  ];

  // 校验命令
  if (!supportedCommands.includes(command)) {
    console.error(`❌ 无效命令！支持的命令：${supportedCommands.join(", ")}`);
    console.log("\n📝 使用示例：");
    console.log("  # 批量铸造+授权");
    console.log(
      "  COMMAND=mint npx hardhat run scripts/erc20.ts --network sepolia",
    );
    console.log("  # 单次转账（需指定 FROM/TO/AMOUNT）");
    console.log(
      "  COMMAND=transfer FROM=0x... TO=0x... AMOUNT=100 npx hardhat run scripts/erc20.ts --network sepolia",
    );
    console.log("  # 查询总供应量");
    console.log(
      "  COMMAND=total-supply npx hardhat run scripts/erc20.ts --network sepolia",
    );
    process.exit(1);
  }

  // 执行对应命令
  console.log(`🚀 执行命令: ${command}`);
  switch (command) {
    case "mint":
      await batchMintAndApprove();
      break;
    case "approve":
      await batchApprove();
      break;
    case "query":
      await batchQueryBalancesAndAllowances();
      break;
    case "total-supply":
      const totalSupply = await getERC20TotalSupply();
      const symbol = await getERC20Symbol();
      console.log(`✅ 代币总供应量: ${totalSupply.formatted} ${symbol}`);
      break;
    case "transfer": {
      const from = process.env.ERC20_FROM;
      const to = process.env.ERC20_TO;
      const amount = process.env.ERC20_AMOUNT;
      if (!from || !to || !amount) {
        throw new Error("❌ 转账命令需配置 FROM/TO/AMOUNT 环境变量");
      }
      await erc20Transfer(from, to, amount);
      break;
    }
    case "transfer-from": {
      const spender = process.env.SPENDER;
      const from = process.env.FROM;
      const to = process.env.TO;
      const amount = process.env.AMOUNT;
      if (!spender || !from || !to || !amount) {
        throw new Error("❌ 第三方转账需配置 SPENDER/FROM/TO/AMOUNT 环境变量");
      }
      await erc20TransferFrom(spender, from, to, amount);
      break;
    }
  }

  console.log("\n🎉 命令执行完成！");
}

// 执行主函数并处理错误
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ 执行失败:", error);
    process.exit(1);
  });
