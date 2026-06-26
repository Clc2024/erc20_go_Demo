import hre from "hardhat";

const network = await hre.network.getOrCreate();
const ethers = network.ethers;

async function main() {
  // 1. 获取部署账户
  const [deployer] = await ethers.getSigners();
  console.log("部署账户地址:", deployer.address);

  // 2. 配置代币参数（可改为从环境变量读取）
  const tokenName = "MyToken";
  const tokenSymbol = "MTK";
  const initialSupply = ethers.parseEther("1000"); // 1000 枚，自动转 wei
  const recipient = deployer.address; // 初始代币发给部署者

  // 3. 获取合约工厂并部署
  const MyERC20 = await ethers.getContractFactory("MyERC20");
  const token = await MyERC20.deploy(
    tokenName,
    tokenSymbol,
    initialSupply,
    recipient,
  );

  // 4. 等待部署上链确认
  await token.waitForDeployment();
  const tokenAddress = await token.getAddress();

  // 5. 输出部署结果
  console.log("MyERC20 合约部署成功");
  console.log("合约地址:", tokenAddress);
  console.log("代币名称:", await token.name());
  console.log("代币符号:", await token.symbol());
  console.log(
    "总供应量:",
    ethers.formatEther(await token.totalSupply()),
    tokenSymbol,
  );
}

// 执行并捕获错误
main().catch((error) => {
  console.error("部署失败:", error);
  process.exitCode = 1;
});
