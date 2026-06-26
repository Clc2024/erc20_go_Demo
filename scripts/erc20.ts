import hre, { network } from "hardhat";
//import { ethers } from "ethers";

const connection = await network.getOrCreate();
const { ethers } = connection;

// ===================== 核心修改1：强化环境变量校验（Sepolia必须配置） =====================
// 从环境变量获取关键配置，缺失则直接报错
const requiredEnv = [
  "CONTRACT_ADDRESS_AUCTION_PROXY",
  "CONTRACT_ADDRESS_ERC20",
];

// 校验必填环境变量
requiredEnv.forEach((key) => {
  if (!process.env[key]) {
    throw new Error(`❌ 环境变量 ${key} 未配置，请在.env文件中补充`);
  }
});

// ====================== 配置区域（根据你的实际情况修改） ======================
// 从环境变量获取MockERC20合约地址，或者直接硬编码
const MockERC20_ADDRESS = process.env.CONTRACT_ADDRESS_ERC20 || "";

// 要操作的测试地址（默认使用Hardhat本地账户）
const [owner1, owner2, owner3, owner4] = await ethers.getSigners();
const TARGET_ADDRESSES = [
  owner1.address, // 账户0（管理员）
  owner2.address, // 账户1（出价者1）
  owner3.address, // 账户2（出价者2）
  owner4.address, // 账户3（出价者3）
];

// const TARGET_ADDRESSES = [
//   "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266", // 账户0（管理员）
//   "0x70997970C51812dc3A010C7d01b50e0d17dc79C8", // 账户1（出价者1）
//   "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC", // 账户2（出价者2）
//   "0x90f79bf6eb2c4f870365e785982e1f101e93b906", // 账户3（出价者3）
//   "0x15d34aaf54267db7d7c367839aaf71a00a2c6a65", // 账户4（出价者4）
// ];

// 每个地址铸造的代币数量（10000枚）
const MINT_AMOUNT = "10000";

// 授权的支出者地址（比如交易所/合约地址，可通过环境变量覆盖）
const SPENDER_ADDRESS = process.env.CONTRACT_ADDRESS_AUCTION_PROXY || "";

// 每个地址授权给支出者的代币数量（默认和铸造数量一致，可单独配置）
const APPROVE_AMOUNT = process.env.APPROVE_AMOUNT || MINT_AMOUNT;
// ==============================================================================

/**
 * 获取MockERC20合约实例
 */
async function getMockERC20Contract() {
  // const connection = await network.getOrCreate();
  // // @ts-ignore - ethers由插件注入
  // const { ethers } = connection;
  // const [signer] = await ethers.getSigners();

  // // 从Hardhat编译产物获取ABI
  // const artifact = await hre.artifacts.readArtifact("MockERC20");
  // return new ethers.Contract(MockERC20_ADDRESS, artifact.abi, signer);

  // ✅ 使用Hardhat官方的getContractAt方法，自动绕过ENS解析
  return await ethers.getContractAt("MockERC20", MockERC20_ADDRESS);
}

/**
 * 给指定地址授权支出者额度
 * @param owner 代币拥有者地址
 * @param spender 被授权的支出者地址
 * @param amount 授权额度（最小单位）
 */
async function approveSpenderForAddress(
  owner: string,
  spender: string,
  amount: bigint,
) {
  const mockERC20 = await getMockERC20Contract();
  const decimals = await mockERC20.decimals();
  const formattedAmount = ethers.formatUnits(amount, decimals);

  console.log(
    `🔑 正在给账户 ${owner} 授权 ${formattedAmount} 枚代币给支出者 ${spender}...`,
  );

  // 切换到代币拥有者的Signer发起授权（approve必须由拥有者发起）
  const signers = await ethers.getSigners();
  const ownerSigner = signers.find(
    (s) => s.address.toLowerCase() === owner.toLowerCase(),
  );
  if (!owner) {
    throw new Error(
      `❌ 找不到地址 ${owner} 对应的Signer（请确保是Hardhat本地账户）`,
    );
  }

  // @ts-ignore - 忽略approve方法的类型错误
  const tx = await mockERC20.connect(ownerSigner).approve(spender, amount);
  // @ts-ignore - 忽略approve方法的类型错误
  const receipt = await tx.wait(1);

  console.log(`✅ 授权成功，交易哈希: ${tx.hash}`);
  console.log(`📌 区块高度: ${receipt!.blockNumber}\n`);
}

/**
 * 批量给所有目标地址授权额度
 */
async function approveAllAddresses() {
  console.log("=== 开始批量授权 MockERC20 代币额度 ===\n");
  console.log("目标合约地址:", MockERC20_ADDRESS);
  console.log("被授权支出者地址:", SPENDER_ADDRESS);
  console.log("每个地址授权数量:", APPROVE_AMOUNT, "枚\n");

  const mockERC20 = await getMockERC20Contract();
  const decimals = await mockERC20.decimals();
  const approveAmount = ethers.parseUnits(APPROVE_AMOUNT, decimals);

  console.log(`代币小数位数: ${decimals}`);
  console.log(`实际授权数量（最小单位）: ${approveAmount.toString()}\n`);

  for (let i = 0; i < TARGET_ADDRESSES.length; i++) {
    const address = TARGET_ADDRESSES[i];
    try {
      await approveSpenderForAddress(address, SPENDER_ADDRESS, approveAmount);
    } catch (error) {
      console.error(
        `❌ 账户${i} (${address}) 授权失败:`,
        (error as Error).message,
      );
      continue;
    }
  }

  console.log("=== 所有地址授权完成 ===");
}

/**
 * 给所有地址铸造代币（铸造后自动授权）
 */
async function mintToAllAddresses() {
  console.log("=== 开始批量铸造 MockERC20 代币 ===\n");
  console.log("目标合约地址:", MockERC20_ADDRESS);
  console.log("每个地址铸造数量:", MINT_AMOUNT, "枚\n");

  const mockERC20 = await getMockERC20Contract();
  const decimals = await mockERC20.decimals();
  const mintAmount = ethers.parseUnits(MINT_AMOUNT, decimals);
  const approveAmount = ethers.parseUnits(APPROVE_AMOUNT, decimals);

  console.log(`代币小数位数: ${decimals}`);
  console.log(`实际铸造数量（最小单位）: ${mintAmount.toString()}\n`);

  for (let i = 0; i < TARGET_ADDRESSES.length; i++) {
    const address = TARGET_ADDRESSES[i];
    try {
      // 1. 铸造代币
      console.log(`🏭 正在给账户${i} (${address}) 铸造代币(${MINT_AMOUNT})...`);
      const tx = await mockERC20.mint(address, mintAmount);
      const receipt = await tx.wait(1);
      console.log(`✅ 铸造成功，交易哈希: ${tx.hash}`);
      console.log(`📌 区块高度: ${receipt!.blockNumber}`);

      // 2. 铸造后自动授权
      await approveSpenderForAddress(address, SPENDER_ADDRESS, approveAmount);
    } catch (error) {
      console.error(
        `❌ 账户${i} (${address}) 铸造/授权失败:`,
        (error as Error).message,
      );
      continue;
    }
  }

  console.log("=== 所有地址铸造+授权完成 ===");
}

/**
 * 查询所有目标地址的代币余额和授权额度
 */
async function queryAllBalancesAndApprovals() {
  console.log("=== 查询 MockERC20 代币余额和授权额度 ===\n");
  console.log("目标合约地址:", MockERC20_ADDRESS);
  console.log("被授权支出者地址:", SPENDER_ADDRESS, "\n");

  const mockERC20 = await getMockERC20Contract();
  const decimals = await mockERC20.decimals();
  const symbol = await mockERC20.symbol();
  const name = await mockERC20.name();

  console.log(`代币名称: ${name}`);
  console.log(`代币符号: ${symbol}`);
  console.log(`小数位数: ${decimals}\n`);

  let totalBalance = 0n;
  for (let i = 0; i < TARGET_ADDRESSES.length; i++) {
    const address = TARGET_ADDRESSES[i];
    console.log(`查询账户${i} (${address}) 的余额和授权额度...`);
    // 查询余额
    const balanceWei = await mockERC20.balanceOf(address);
    const balance = ethers.formatUnits(balanceWei, decimals);
    // 查询授权额度
    const allowanceWei = await mockERC20.allowance(address, SPENDER_ADDRESS);
    const allowance = ethers.formatUnits(allowanceWei, decimals);

    console.log(`账户${i} (${address}):`);
    console.log(`  余额: ${balance} ${symbol}`);
    console.log(`  授权给${SPENDER_ADDRESS}的额度: ${allowance} ${symbol}`);

    totalBalance += balanceWei;
  }

  console.log(
    `\n📊 所有地址总余额: ${ethers.formatUnits(
      totalBalance,
      decimals,
    )} ${symbol}`,
  );
}

/**
 * 主函数：根据命令行参数执行对应功能
 */
async function main() {
  // 从环境变量读取命令
  const command = process.env.COMMAND?.toLowerCase();

  // 扩展命令支持：mint(铸造+授权)、approve(单独授权)、query(查询余额+授权)
  if (!command || !["mint", "approve", "list"].includes(command)) {
    console.error("❌ 无效命令！请设置 COMMAND 环境变量为 mint/approve/query");
    console.log("示例：");
    console.log("  # 铸造代币并自动授权");
    console.log(
      "  COMMAND=mint SPENDER_ADDRESS=0xxxx npx hardhat run scripts/mock_erc20.ts --network localhost",
    );
    console.log("  # 单独执行授权操作");
    console.log(
      "  COMMAND=approve APPROVE_AMOUNT=5000 npx hardhat run scripts/mock_erc20.ts --network localhost",
    );
    console.log("  # 查询余额和授权额度");
    console.log(
      "  COMMAND=list SPENDER_ADDRESS=0xxxx npx hardhat run scripts/mock_erc20.ts --network localhost",
    );
    process.exit(1);
  }

  console.log(`🚀 执行命令: ${command}`);

  if (command === "mint") {
    await mintToAllAddresses();
  } else if (command === "approve") {
    await approveAllAddresses();
  } else if (command === "list") {
    await queryAllBalancesAndApprovals();
  }
}

// 执行脚本并处理错误
main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ 执行失败:", error);
    process.exit(1);
  });
