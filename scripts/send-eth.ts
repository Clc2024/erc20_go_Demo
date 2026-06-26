import hre from "hardhat";

const connection = await hre.network.getOrCreate();
const { ethers } = connection;

async function main() {
  // 1. 获取签名者（默认使用节点第一个账户作为转出方）
  const [sender1, sender2] = await ethers.getSigners();
  console.log("地址1:", sender1.address);
  console.log("地址2:", sender2.address);

  const sender = sender2;
  // 2. 配置转账参数
  const recipient = sender1.address; // 接收地址
  const amount = "100"; // 转账数量，单位：ETH

  // 3. 查询转账前余额
  const senderBalanceBefore = await ethers.provider.getBalance(sender.address);
  const recipientBalanceBefore = await ethers.provider.getBalance(recipient);

  console.log(
    `转账前转出方余额: ${ethers.formatEther(senderBalanceBefore)} ETH`,
  );
  console.log(
    `转账前接收方余额: ${ethers.formatEther(recipientBalanceBefore)} ETH`,
  );
  console.log(`\n正在转账 ${amount} ETH 到 ${recipient}...`);

  // 4. 发送 ETH 交易
  const tx = await sender.sendTransaction({
    to: recipient,
    value: ethers.parseEther(amount),
  });

  // 5. 等待交易上链确认
  const receipt = await tx.wait(1);

  // 6. 查询转账后余额并打印结果
  const senderBalanceAfter = await ethers.provider.getBalance(sender.address);
  const recipientBalanceAfter = await ethers.provider.getBalance(recipient);

  console.log("\n✅ 转账成功！");
  console.log("交易哈希:", tx.hash);
  console.log("区块高度:", receipt!.blockNumber);
  console.log(
    `转账后转出方 ${sender.address} 余额: ${ethers.formatEther(
      senderBalanceAfter,
    )} ETH`,
  );
  console.log(
    `转账后接收方 ${recipient} 余额: ${ethers.formatEther(
      recipientBalanceAfter,
    )} ETH`,
  );
}

main().catch((error) => {
  console.error("转账失败:", error);
  process.exit(1);
});
