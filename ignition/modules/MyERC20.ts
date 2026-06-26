import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

const MyERC20Module = buildModule("MyERC20Module", (m) => {
  // 1. 读取部署参数：可通过命令行传入，也可在此写默认值
  const name = m.getParameter("name", "MyToken");
  const symbol = m.getParameter("symbol", "MTK");
  const initialSupply = m.getParameter("initialSupply", 10000_000000000000000000n); // 默认 10000 枚，单位 wei
  const recipient = m.getParameter("recipient", m.getAccount(0)); // 默认给第一个部署账户

  // 2. 部署合约，传入构造函数参数
  const myERC20 = m.contract("MyERC20", [name, symbol, initialSupply, recipient]);

  // 3. 导出合约实例，供后续调用/验证使用
  return { myERC20 };
});

export default MyERC20Module;