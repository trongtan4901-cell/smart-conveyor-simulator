
class Conveyor:
    def __init__(self, name):
        self.name = name
        self.running = False

    def start(self):
        self.running = True
        print(f"{self.name}: RUNNING")

    def stop(self):
        self.running = False
        print(f"{self.name}: STOPPED")


class Sensor:
    def __init__(self, name):
        self.name = name
        self.detected = False

    def detect(self):
        self.detected = True
        print(f"{self.name}: OBJECT DETECTED")

    def reset(self):
        self.detected = False


def main():
    bt1 = Conveyor("BT1")
    bt2 = Conveyor("BT2")
    l1 = Sensor("L1")

    print("=== SMART CONVEYOR SIMULATOR ===")

    bt1.start()

    command = input("Object detected at L1? (y/n): ")

    if command.lower() == "y":
        l1.detect()
        bt1.stop()
        bt2.start()
    else:
        print("No object detected.")
        bt1.start()

    print("=== SIMULATION FINISHED ===")


if __name__ == "__main__":
    main()
  
